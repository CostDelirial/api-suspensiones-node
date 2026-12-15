import { Router } from 'express';
import AuthController from '../controllers/auth.controller';
import AuthMiddleware from '../middlewares/authenticate.middleware';

const authRouter = Router();
const authController = new AuthController();

authRouter.post('/login', authController.login.bind(authController));
authRouter.get('/', AuthMiddleware.autetication, authController.auth.bind(authController));

export default authRouter;
