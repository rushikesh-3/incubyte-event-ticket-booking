import { Router } from 'express';
import { login, register } from '../controllers/auth.controller';
import { validateLogin, validateRegistration } from '../validators/auth.validator';

const authRoutes = Router();

authRoutes.post('/register', validateRegistration, register);
authRoutes.post('/login', validateLogin, login);

export default authRoutes;
