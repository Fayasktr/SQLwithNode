import express from "express"
import { loadLogin,login, loadDashboard,logout,edituser,deleteuser, addUser} from "../controller/adminController.js"

let router= express.Router()

router.get('/login',loadLogin)
router.post('/login',login)
router.get('/dashboard',loadDashboard)
router.get('/logout',logout)
router.post('/edituser',edituser)
router.post('/deleteuser',deleteuser)
router.post('/adduser',addUser)

export default router