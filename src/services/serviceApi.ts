
import { apiRequest } from './api';

export type AuthUser = {
  _id: string;
  playerId?: string | null;
  username: string;
  displayName?: string;
  email: string;
  avatar?: string;
  countryCode?: string | null;
  onboardingCompleted?: boolean;
  termsAcceptedAt?: string | null;
};

export type AuthResponse = {
  success: boolean;
  message: string;
  data?: {
    user: AuthUser;
    accessToken: string;
    expiresIn?: number;
  };
};

export type UserProfileResponse = {
  success?: boolean;
  message?: string;
  data?: {
    user?: AuthUser;
  } | AuthUser;
  user?: AuthUser;
};

export const registerUserRequest = (data: {
  username: string;
  displayName: string;
  email: string;
  password: string;
}) => {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: data,
  });
};

export const loginUserRequest = (data: {
  email: string;
  password: string;
}) => {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: data,
  });
};

export const getUserProfileRequest = (token: string) => {
  return apiRequest<UserProfileResponse>('/auth/me', {
    method: 'GET',
    token,
  });
};

export const updateUserProfileRequest = (
  token: string,
  data: {
    displayName?: string;
    avatar?: string;
    preferredLanguage?: 'en' | 'hi';
    countryCode?: string | null;
    acceptTerms?: boolean;
    completeOnboarding?: boolean;
  },
) => {
  return apiRequest<UserProfileResponse>('/auth/me', {
    method: 'PATCH',
    body: data,
    token,
  });
};

export const deleteUserAccountRequest = (
  token: string,
  data: { password: string },
) => {
  return apiRequest('/auth/me', {
    method: 'DELETE',
    body: data,
    token,
  });
};

export const logoutUserRequest = (token: string) => {
  return apiRequest<{
    success: boolean;
    message: string;
  }>('/auth/logout', {
    method: 'POST',
    token,
  });
};
