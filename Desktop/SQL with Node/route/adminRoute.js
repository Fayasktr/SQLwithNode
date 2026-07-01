import express from "express";
import * as adminCtrl from '../controller/adminController.js';


const router =express.Router();
router.get("/dashboard",adminCtrl.dashboard);

router.post('/dashboard/delete/:email',adminCtrl.deleteUser);
export default router;

