import pool from '../config/db.js';

export const createUser=async (name,email,password)=>{
    const quary=`insert into users (name,email,password) values ($1,$2,$3) returning *;`;

    const result= await pool.query(quary,[name,email,password]);
    return result.rows[0];
}

export const searchByEmail=async (email)=>{
    const result=await pool.query(`select * from users where email=$1`,[email]);

    return result.rows[0];
}

export const allUsers=async ()=>{
    const result=await pool.query(`select * from users where name != 'admin'`);
    return result.rows;
}

export const deleteUser=async(email)=>{
    await pool.query('delete from users where email=$1;',[email]);
    return;
}