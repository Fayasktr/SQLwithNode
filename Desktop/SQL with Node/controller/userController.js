import * as userModel from '../model/userModel.js';

export const loginPage=(req,res)=>{
    console.log("first signup page")
    res.render("login");
}

export const login=async(req,res)=>{
    let {email,password}=req.body;
    let user=await userModel.searchByEmail(email);
    console.log(email,password,user);
    if(!user){
        res.render('login',{error:'user not exist'})
        return;
    }
    if(user.password!=password){
        res.render('login',{error:'password not match'});
        return;
    }
    if(email==process.env.adminEmail){
        res.redirect("/dashboard");
        return;
    }
    res.render("home",{name:user.name});
}

export const signUpPage=(req,res)=>{
    res.render("signUp");
}
export const signUp=async(req,res)=>{
    let {name,email,password}=req.body;
    if(!name||!email||!password){
        res.render("signUp",{error:'all fields are required'});
    }
    console.log(name,email,password)
    await userModel.createUser(name,email,password);
    res.redirect("/login");
}
