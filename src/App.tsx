import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/theme/ThemeContext";
import { LanguageProvider } from "@/i18n";
import { AuthProvider } from "@/features/auth/context/AuthContext";
import { CountryProvider } from "@/core/context/CountryContext";
import { ToastProvider } from "@/core/context/ToastContext";
import { BackToTop } from "@/core/components/BackToTop";
import { ScrollToTop } from "@/core/components/ScrollToTop";

import HomePage from "@/app/page";
import ProductsPage from "@/app/products/page";
import AuctionsPage from "@/app/auctions/page";
import LoginPage from "@/app/auth/login/page";
import RegisterPage from "@/app/auth/register/page";
import ForgotPasswordPage from "@/app/auth/forgot-password/page";
import PendingApprovalPage from "@/app/auth/pending-approval/page";
import SubscriptionPaymentPage from "@/app/auth/subscription-payment/page";
import UpdateDocumentsPage from "@/app/auth/update-documents/page";

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <CountryProvider>
              <ToastProvider>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/products" element={<ProductsPage />} />
                  <Route path="/auctions" element={<AuctionsPage />} />
                  <Route path="/auth/login" element={<LoginPage />} />
                  <Route path="/auth/register" element={<RegisterPage />} />
                  <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/auth/pending-approval" element={<PendingApprovalPage />} />
                  <Route path="/auth/subscription-payment" element={<SubscriptionPaymentPage />} />
                  <Route path="/auth/update-documents" element={<UpdateDocumentsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                <BackToTop />
              </ToastProvider>
            </CountryProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
};

export default App;
