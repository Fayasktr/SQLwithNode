import { errorMonitor } from "events";
import asyncHandler from "express-async-handler";
import bcrypt from "bcrypt";
import User from "../models/userModel.js"


const login = asyncHandler(async (req, res) => {
    res.render('userSide/login')
})
const signUp = asyncHandler(async (req, res) => {

    res.render('userSide/signUp')
})
const signUpUser = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    console.log(req.body)
    const hashedPassword = await bcrypt.hash(password, 10)
    if (name.trim() == "" || !email || password.trim() == "") {
        res.status(400);
        res.redirect('userSide/signUp')
        throw new Error('please fill all area.. ');
    } else {
        const existUser = await User.findOne({ email: email });
        if (existUser) {
            res.status(400);
            throw new Error('User already exist..')
        }
    }

    const newUser = await User.create({
        name,
        email,
        password: hashedPassword
    })
    console.log("new user:", newUser);

    // await newUser.save
    if (newUser) {
        res.render('userSide/login');
    } else {
        res.status(400)
        throw new Error("invalid..")
    }
    res.render('userSide/home', { name });
    console.log(hashedPassword)
    console.log(req.body)
})

const uAuth = { login, signUp, signUpUser }
export default uAuth;