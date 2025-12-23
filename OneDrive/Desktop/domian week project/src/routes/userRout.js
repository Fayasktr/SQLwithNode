import express from "express";
import uAuth from "../controller/userController.js";

const router = express.Router()

router.get('/', uAuth.login)
router.get('/signUp', uAuth.signUp)
router.post('/signUp',uAuth.signUpUser,()=>{
    console.log('hello')
})





const userRout = router;
export default userRout;