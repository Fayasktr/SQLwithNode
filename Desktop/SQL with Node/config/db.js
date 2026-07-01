import {Pool} from 'pg';

const pool=new Pool({
    user:"postgres",
    password:"fayas",
    host:"localhost",
    database:"usermanagement",
    port:5432
});

export default pool;