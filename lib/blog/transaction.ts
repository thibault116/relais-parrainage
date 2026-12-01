import {query,inTransaction,database} from '../db';import {Pool} from 'pg';
let queue:Promise<unknown>=Promise.resolve();
export async function transaction<T>(fn:(q:typeof query)=>Promise<T>){const run=()=>inTransaction(async q=>{await q("UPDATE blog_lock SET id='main' WHERE id='main'");return fn(q);});if(database() instanceof Pool)return run();const work=queue.then(run);queue=work.catch(()=>{});return work;}
