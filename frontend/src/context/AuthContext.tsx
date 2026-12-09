import React, { createContext, useContext, useEffect, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import { apiFetch } from "../api/client";
import { getRecaptchaToken } from "../utils/recaptcha";

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: "superadmin" | "doctor" | "receptionist";
  clinicId: number | null;
  hasPassword?: boolean;
  avatarDataUrl?: string | null;
}

export interface ClinicSummary {
  id: number;
  name: string;
  branchName: string;
  addressLines: string;
  contactNumbers: string;
  doctorDisplayName: string;
  doctorQualifications: string;
  doctorDesignation: string;
  status: string;
  planName: string;
  catalogHeading: string;
  defaultConsultationFee: number;
  receptionistCanEditBills: boolean;
  receptionistCanDeleteBills: boolean;
  logoDataUrl: string | null;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  daysLeft: number;
  isExpired: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  clinic: ClinicSummary | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{
    requiresEmailConfirmation?: boolean;
    email?: string;
    message?: string;
  }>;
  confirmLoginEmail: (email: string, code: string) => Promise<void>;
  loginWithPasskey: (email?: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<{
    needsOnboarding?: boolean;
    email?: string;
    fullName?: string;
    googleIdToken?: string;
  }>;
  completeGoogleSignup: (payload: {
    idToken: string;
    clinicName: string;
    branchName: string;
    fullName: string;
    contactNumbers?: string;
    password?: string;
  }) => Promise<void>;
  signup: (payload: {
    clinicName: string;
    branchName: string;
    fullName: string;
    email: string;
    password: string;
    contactNumbers?: string;
    otpCode: string;
  }) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  setSession: (token: string, user: AuthUser, clinic: ClinicSummary | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [clinic, setClinic] = useState<ClinicSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    const token = localStorage.getItem("opdhub_token");
    if (!token) {
      setUser(null);
      setClinic(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ user: AuthUser; clinic: ClinicSummary | null }>("/api/auth/me");
      setUser(res.user);
      setClinic(res.clinic);
    } catch {
      localStorage.removeItem("opdhub_token");
      setUser(null);
      setClinic(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMe();
  }, []);

  const login = async (email: string, password: string) => {
    const recaptchaToken = await getRecaptchaToken("login");
    const res = await apiFetch<{
      requiresEmailConfirmation?: boolean;
      email?: string;
      message?: string;
      token?: string;
      user?: AuthUser;
      clinic?: ClinicSummary | null;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, recaptchaToken }),
    });
    if (res.requiresEmailConfirmation) {
      return {
        requiresEmailConfirmation: true,
        email: res.email,
        message: res.message,
      };
    }
    if (res.token && res.user) {
      localStorage.setItem("opdhub_token", res.token);
      setUser(res.user);
      setClinic(res.clinic ?? null);
    }
    return {};
  };

  const confirmLoginEmail = async (email: string, code: string) => {
    const res = await apiFetch<{ token: string; user: AuthUser; clinic: ClinicSummary | null }>(
      "/api/auth/confirm-login-email",
      {
        method: "POST",
        body: JSON.stringify({ email, code }),
      }
    );
    localStorage.setItem("opdhub_token", res.token);
    setUser(res.user);
    setClinic(res.clinic);
  };

  const loginWithGoogle = async (idToken: string) => {
    const res = await apiFetch<{
      needsOnboarding?: boolean;
      email?: string;
      fullName?: string;
      googleIdToken?: string;
      token?: string;
      user?: AuthUser;
      clinic?: ClinicSummary | null;
    }>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    });
    if (res.needsOnboarding) {
      return {
        needsOnboarding: true,
        email: res.email,
        fullName: res.fullName,
        googleIdToken: res.googleIdToken,
      };
    }
    if (res.token && res.user) {
      localStorage.setItem("opdhub_token", res.token);
      setUser(res.user);
      setClinic(res.clinic ?? null);
    }
    return {};
  };

  const completeGoogleSignup = async (payload: {
    idToken: string;
    clinicName: string;
    branchName: string;
    fullName: string;
    contactNumbers?: string;
    password?: string;
  }) => {
    const res = await apiFetch<{ token: string; user: AuthUser; clinic: ClinicSummary | null }>(
      "/api/auth/google-signup",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    localStorage.setItem("opdhub_token", res.token);
    setUser(res.user);
    setClinic(res.clinic);
  };

  const loginWithPasskey = async (email?: string) => {
    const { challengeToken, options } = await apiFetch<{ challengeToken: string; options: any }>(
      "/api/auth/passkey/login-options",
      {
        method: "POST",
        body: JSON.stringify({ email: email?.trim() || null }),
      }
    );
    const assertion = await startAuthentication({ optionsJSON: options });
    const res = await apiFetch<{ token: string; user: AuthUser; clinic: ClinicSummary | null }>(
      "/api/auth/passkey/login",
      {
        method: "POST",
        body: JSON.stringify({ challengeToken, assertionResponse: assertion }),
      }
    );
    localStorage.setItem("opdhub_token", res.token);
    setUser(res.user);
    setClinic(res.clinic);
  };

  const signup = async (payload: {
    clinicName: string;
    branchName: string;
    fullName: string;
    email: string;
    password: string;
    contactNumbers?: string;
    otpCode: string;
  }) => {
    const recaptchaToken = await getRecaptchaToken("signup");
    const res = await apiFetch<{ token: string; user: AuthUser; clinic: ClinicSummary | null }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ ...payload, recaptchaToken }),
    });
    localStorage.setItem("opdhub_token", res.token);
    setUser(res.user);
    setClinic(res.clinic);
  };

  const logout = () => {
    localStorage.removeItem("opdhub_token");
    setUser(null);
    setClinic(null);
  };

  const setSession = (token: string, nextUser: AuthUser, nextClinic: ClinicSummary | null) => {
    localStorage.setItem("opdhub_token", token);
    setUser(nextUser);
    setClinic(nextClinic);
  };

  return (
    <AuthContext.Provider value={{ user, clinic, loading, login, confirmLoginEmail, loginWithPasskey, loginWithGoogle, completeGoogleSignup, signup, logout, refreshMe, setSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
