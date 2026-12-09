import type { NextFunction, Request, Response } from 'express';
import { clearAuthCookie, setAuthCookie } from '../../utils/cookies';
import type { LoginInput, OrganizationRegisterInput } from './auth.schema';
import { loginAdmin, loginOrganization, registerOrganization } from './auth.service';

export async function handleOrganizationRegister(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { organization, token } = await registerOrganization(req.body as OrganizationRegisterInput);
    setAuthCookie(res, token);
    res.status(201).json({
      success: true,
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleOrganizationLogin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { organization, token } = await loginOrganization(req.body as LoginInput);
    setAuthCookie(res, token);
    res.status(200).json({
      success: true,
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
}

export function handleOrganizationLogout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    data: { message: 'Logged out successfully.' },
  });
}

export function handleOrganizationMe(req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: { organization: req.organization },
  });
}

export async function handleAdminLogin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { admin, token } = await loginAdmin(req.body as LoginInput);
    setAuthCookie(res, token);
    res.status(200).json({
      success: true,
      data: { admin },
    });
  } catch (error) {
    next(error);
  }
}

export function handleAdminLogout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    data: { message: 'Logged out successfully.' },
  });
}

export function handleAdminMe(req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: { admin: req.admin },
  });
}
