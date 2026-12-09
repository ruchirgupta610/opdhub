import React, { useCallback, useEffect, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import { apiFetch } from "../api/client";
import { getRecaptchaToken } from "../utils/recaptcha";
import { AuthContext, type AuthUser, type ClinicSummary } from "./useAuth";

export type { AuthUser, ClinicSummary };

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [clinic, setClinic] = useState<ClinicSummary | null>(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("opdhub_token")));

  const refreshMe = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("opdhub_token");
    if (!token) return;
    let active = true;
    apiFetch<{ user: AuthUser; clinic: ClinicSummary | null }>("/api/auth/me")
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setClinic(res.clinic);
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem("opdhub_token");
        setUser(null);
        setClinic(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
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

  const loginWithGoogle = useCallback(async (idToken: string) => {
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
  }, []);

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
