
import type { Request, Response, NextFunction } from "express";
import { signupUser, loginUser } from "./auth.service";
import { validateSignup, validateLogin } from "./auth.validation";
import AppError from "../../utils/app-error";

export const signup = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const error = validateSignup(req.body);

    if (error) {
      throw new AppError(error, 400);
    }

    const user = await signupUser(req.body);

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user,
    });
  } catch (error: any) {
    if (error.code === "23505") {
      return next(new AppError("Email already exists", 409));
    }

    return next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const error = validateLogin(req.body);

    if (error) {
      throw new AppError(error, 400);
    }

    const result = await loginUser(req.body);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "Invalid email or password") {
      return next(new AppError("Invalid email or password", 401));
    }

    return next(error);
  }
};
