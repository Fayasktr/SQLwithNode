import express from 'express';
import * as userCtrl from '../controller/userController.js';

const router=express.Router();

router.get('/',userCtrl.loginPage);
router.post('/',userCtrl.login);
router.get('/signUp',userCtrl.signUpPage);
router.post('/signUp',userCtrl.signUp);

export default router;