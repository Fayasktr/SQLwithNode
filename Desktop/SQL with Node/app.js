import express from 'express';
import dotenv from 'dotenv';
import pool from './config/db.js';
import userRoute from './route/userRoute.js';
import adminRoute from './route/adminRoute.js';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

let app=express();

app.use(express.urlencoded({extended: true }));
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.set("views", path.join(__dirname, "views"));
app.set("view engine","ejs");


app.use(userRoute);
app.use(adminRoute);

let PORT =process.env.PORT||9876;

app.listen(PORT,()=>console.log(`http://localhost:${PORT}`))