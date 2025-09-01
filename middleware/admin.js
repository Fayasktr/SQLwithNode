
let checkSession=(req,res,next)=>{
    if(req.session.admin){
        next()
    }
}