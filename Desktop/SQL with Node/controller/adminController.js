import * as userModel from '../model/userModel.js';


export const dashboard=async(req,res)=>{
    const users=await userModel.allUsers();
    res.render("dashboard",{users});
}

export const deleteUser=async(req,res)=>{
    let email=req.params.email;
    await userModel.deleteUser(email);
    res.redirect('/dashboard');
}