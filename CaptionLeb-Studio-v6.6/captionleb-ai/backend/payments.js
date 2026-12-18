const {run,one,tx,fail}=require('./store');
const env=process.env;
const stripe=env.STRIPE_SECRET_KEY&&env.STRIPE_WEBHOOK_SECRET?new (require('stripe'))(env.STRIPE_SECRET_KEY):null;
function apply(event){
 const obj=event.data.object;
 const u=one('SELECT * FROM users WHERE customer=?',obj.customer||'');
 if(!u)return;
 tx(()=>{
  if(event.type==='customer.subscription.deleted'){
   run('UPDATE users SET subscription=NULL,renew=0 WHERE id=? AND subscription=?',u.id,obj.id);
   return;
  }
  if(event.type==='customer.subscription.updated'){
   run('UPDATE users SET renew=? WHERE id=? AND subscription=?',obj.cancel_at_period_end?0:1,u.id,obj.id);
   return;
  }
  if(event.type!=='invoice.paid'||obj.currency!=='usd'||obj.status!=='paid')return;
  const details=obj.parent?.subscription_details||obj.subscription_details;
  const meta=details?.metadata, sub=details?.subscription||obj.subscription;
  if(!meta||meta.account!==u.id||!sub||!one('SELECT name FROM plans WHERE name=? AND cents>0',meta.plan))return;
  const line=obj.lines.data.find(l=>l.parent?.type==='subscription_item_details'||l.type==='subscription');
  if(!line?.period.end||!Number.isSafeInteger(+meta.minutes)||+meta.minutes<=0)fail('Invoice metadata missing.');
  if(!run('INSERT OR IGNORE INTO invoices VALUES(?,?,?,?,?,?)',obj.id,u.id,obj.amount_paid,obj.created*1000,obj.hosted_invoice_url||'',meta.plan).changes)return;
  run('DELETE FROM checkouts WHERE uid=?',u.id);
  const end=line.period.end*1000;
  if(end>Math.max(u.until,Date.now())){
   run('UPDATE users SET plan=?,minutes=?,until=?,subscription=?,renew=1 WHERE id=?',meta.plan,+meta.minutes,end,sub,u.id);
   run('INSERT INTO entries VALUES(?,?,?,?)',u.id,+meta.minutes,'Subscription allowance reset',Date.now());
  }
 });
}
function webhook(req,res){
 if(!stripe)return res.sendStatus(503);
 try{apply(stripe.webhooks.constructEvent(req.body,req.headers['stripe-signature'],env.STRIPE_WEBHOOK_SECRET));res.sendStatus(200)}
 catch{res.sendStatus(400)}
}
async function checkout(u,plan,origin){
 if(!stripe)fail('Stripe checkout is not configured.',503);
 if(u.subscription)fail('Manage your existing subscription in Billing.');
 const p=one('SELECT * FROM plans WHERE name=? AND cents>0',plan);
 if(!p)fail('Select a paid plan.');
 const now=Date.now();
 const old=one('SELECT * FROM checkouts WHERE uid=?',u.id);
 if(old?.expires>now)fail('A checkout is already open. Finish it or wait for it to expire.');
 run('INSERT OR REPLACE INTO checkouts VALUES(?,?,?)',u.id,now+3600000,'');
 try{
  if(!u.customer){
    const c=await stripe.customers.create({email:u.email,metadata:{account:u.id}},{idempotencyKey:'customer-'+u.id});
    u.customer=c.id;run('UPDATE users SET customer=? WHERE id=?',c.id,u.id);
  }
  const session=await stripe.checkout.sessions.create({customer:u.customer,mode:'subscription',
   line_items:[{price_data:{currency:'usd',unit_amount:p.cents,recurring:{interval:'month'},product_data:{name:'CaptionLeb '+plan}},quantity:1}],
   subscription_data:{metadata:{account:u.id,plan,minutes:String(p.minutes)}},
   expires_at:Math.floor(now/1000)+3300,success_url:origin+'/#billing',cancel_url:origin+'/#billing'});
  run('UPDATE checkouts SET url=? WHERE uid=?',session.url,u.id);
  return {url:session.url};
 }catch(e){run('DELETE FROM checkouts WHERE uid=?',u.id);throw e}
}
async function portal(u,origin){
 if(!stripe||!u.customer)fail('No Stripe billing account yet.');
 return {url:(await stripe.billingPortal.sessions.create({customer:u.customer,return_url:origin+'/#billing'})).url};
}
async function renewal(u,renew){
 if(!u.subscription||!stripe)fail('No linked subscription.');
 await stripe.subscriptions.update(u.subscription,{cancel_at_period_end:!renew});
 run('UPDATE users SET renew=? WHERE id=?',renew?1:0,u.id);
}
module.exports={apply,webhook,checkout,portal,renewal,enabled:!!stripe};
