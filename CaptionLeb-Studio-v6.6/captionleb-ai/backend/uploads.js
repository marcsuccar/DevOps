const fs = require('node:fs/promises');
const {randomUUID} = require('node:crypto');
const path = require('node:path');
const express = require('express');

module.exports = function register(app, root, limit,quota) {
  const transfers = new Map();
  const downloads = new Map();
  setInterval(() => {
    for (const map of [transfers, downloads]) for (const [id, entry] of map) {
      if (!entry.busy && Date.now()-entry.time > 3600000) {
        map.delete(id);
        fs.rm(entry.path,{force:true}).catch(console.error);
      }
    }
  },60000).unref();
  app.post('/api/uploads',(req,res)=>{
    const size = req.body.size;
    if (!Number.isSafeInteger(size) || size<=0 || size>limit)
      return res.status(413).json({error:'Invalid file size or server storage policy exceeded.'});
    const owner=req.uid;
    const pending=[...transfers.values()].filter(x=>x.owner===owner);
    if(owner&&(pending.length>=6||pending.reduce((n,x)=>n+x.size,size)>quota))return res.status(429).json({error:'Upload quota reached. Try later.'});
    const id=randomUUID();
    transfers.set(id,{owner,size,path:path.join(root,id),offset:0,time:Date.now()});
    res.json({id});
  });
  app.get('/api/uploads/:id',(req,res)=>{
    const entry=transfers.get(req.params.id);
    if (!entry||entry.owner!==req.uid) return res.sendStatus(404);
    res.json({offset:entry.offset});
  });
  app.put('/api/uploads/:id',express.raw({limit:'8mb'}),async(req,res)=>{
    const entry=transfers.get(req.params.id);
    if (!entry||entry.owner!==req.uid) return res.sendStatus(404);
    if (entry.busy || Number(req.query.offset)!==entry.offset) return res.sendStatus(409);
    if (!Buffer.isBuffer(req.body)||!req.body.length||entry.offset+req.body.length>entry.size)
      return res.sendStatus(400);
    entry.busy=true;
    try {
      // Write at the acknowledged offset so retrying a partial disk write is safe.
      const file=await fs.open(entry.path,entry.offset?'r+':'w',0o600);
      try {
        let n=0;
        while(n<req.body.length){
          const {bytesWritten}=await file.write(req.body,n,req.body.length-n,entry.offset+n);
          if(!bytesWritten) throw Error('Disk write stalled');
          n+=bytesWritten;
        }
      } finally {await file.close()}
      entry.offset+=req.body.length;
      entry.time=Date.now();
      res.json({offset:entry.offset});
    } catch {res.status(507).json({error:'Check available disk space.'})}
    finally {entry.busy=false}
  });
  app.get('/api/download/:id',(req,res)=>{
    const entry=downloads.get(req.params.id);
    if (!entry||entry.owner!==req.uid) return res.sendStatus(404);
    entry.time=Date.now();
    entry.busy++;
    res.download(entry.path,entry.name,()=>{entry.busy--;entry.time=Date.now()});
  });
  return {
    entry(id,owner){
      const e=transfers.get(id);
      if(e&&e.owner===owner&&!e.busy&&e.offset===e.size){e.time=Date.now();return e}
    },
    async fromSaved(source,size,owner){
      const pending=[...transfers.values()].filter(x=>x.owner===owner);
      if(pending.length>=6||pending.reduce((n,x)=>n+x.size,size)>quota)return null;
      const id=randomUUID(),target=path.join(root,id);
      const entry={owner,size,path:target,offset:size,time:Date.now(),busy:true};
      transfers.set(id,entry);
      try{
        // A job deletes its own temporary link. Saved originals remain immutable.
        try{await fs.link(source,target)}
        catch(e){
          if(!['EXDEV','ENOTSUP','EPERM','EOPNOTSUPP'].includes(e.code))throw e;
          await fs.copyFile(source,target,fs.constants.COPYFILE_EXCL);
        }
        entry.busy=false;
        return {id};
      }catch(e){transfers.delete(id);throw e}
    },
    consume(id){transfers.delete(id)},
    attach(req,res,next){
      if(req.file || !req.body.uploadId) return next();
      const entry=transfers.get(req.body.uploadId);
      if(!entry || entry.busy || entry.offset!==entry.size)
        return res.status(409).json({error:'Upload incomplete or expired. Please retry.'});
      transfers.delete(req.body.uploadId);
      req.file={path:entry.path,mimetype:'application/octet-stream'};
      next();
    },
    ready(file,name){
      const id=randomUUID();
      downloads.set(id,{path:file,name,time:Date.now(),busy:0});
      return '/api/download/'+id;
    }
  };
};
