let express = require('express')
const { register } = require('module')
let router= express.Router()

router.get('/login',(req,res)=>{
    // res.render('user/login')
})
router.get('/register',(req,res)=>{
    // res.render(user/register)
})

module.exports=router