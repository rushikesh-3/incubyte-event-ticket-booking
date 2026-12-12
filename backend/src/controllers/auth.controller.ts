import type { NextFunction, Request, Response } from 'express';
import { loginUser, registerUser } from '../services/auth.service';
import type { LoginInput, RegistrationInput } from '../validators/auth.validator';

export async function register(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await registerUser(request.body as RegistrationInput);
    response.status(201).json({ message: 'User registered successfully', user });
  } catch (error) {
    next(error);
  }
}

export async function login(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser(request.body as LoginInput);
    response.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
