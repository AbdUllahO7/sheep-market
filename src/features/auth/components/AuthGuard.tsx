import React, { useEffect, useTransition } from 'react';
import { useRouter } from "@/compat/navigation";
import Image from "@/compat/Image";
import { useAuth } from '../context/AuthContext';

interface AuthGuardProps {
  children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
  const { isAuthenticated, isLoading, verificationStatus } = useAuth();
  const router = useRouter();
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      startTransition(() => {
        router.replace('/auth/login');
      });
      return;
    }

    if (verificationStatus === 'pending_otp') {
      startTransition(() => {
        router.replace('/auth/register?step=2');
      });
      return;
    }
  }, [isAuthenticated, isLoading, verificationStatus, router]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-[#070D09] flex flex-col items-center justify-center p-4">
        <div className="relative mb-6">
          <div className="w-24 h-24 rounded-full border-2 border-[#1E2C22] border-t-[#D3E2D8] animate-spin flex items-center justify-center"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-12 h-12">
              <Image
                src="/Sheep/logo-white.png"
                alt="سوق الغنم"
                fill
                className="object-contain"
                priority
              />
            </div>
          </div>
        </div>
        <h2 className="text-lg font-bold text-white tracking-wide">سوق الغنم</h2>
        <p className="text-xs text-[#7D9B86] mt-1 animate-pulse">جاري التحقق من أمان الجلسة والتوثيق...</p>
      </div>
    );
  }

  if (!isAuthenticated || verificationStatus === 'pending_otp') {
    return null;
  }

  return <>{children}</>;
};
