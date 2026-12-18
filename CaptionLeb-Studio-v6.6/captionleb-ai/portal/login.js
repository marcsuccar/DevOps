
let register=false,invite=false;
const $=id=>document.getElementById(id);
$('mode').onclick=()=>{
 register=!register;$('invite').hidden=!register||!invite;$('heading').textContent=register?'Create an account':'Welcome back';
 document.querySelector('p').textContent=register?'Review the terms and privacy notice before registering.':'Sign in to edit subtitles and manage your videos.';
 $('submitBtn').textContent=register?'Register':'Sign in';$('mode').textContent=register?'Sign in instead':'Create an account';
 $('login').elements.password.autocomplete=register?'new-password':'current-password';
};
fetch('/auth/config').then(r=>r.json()).then(data=>{invite=data.invite;$('invite').hidden=!register||!invite;$('google').hidden=!data.google;});
$('login').onsubmit=async e=>{
 e.preventDefault();$('submitBtn').disabled=true;
 try{
 const r=await fetch('/auth/'+(register?'register':'login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Please try again later.');
 location.href='/';
 }catch(err){$('message').textContent=err.message}finally{$('submitBtn').disabled=false}
};
