import { createContext, useContext } from "react";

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

export interface AuthContextValue {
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

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
