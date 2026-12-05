"use client";

import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/components/auth/AuthProvider';
import { apiClient } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { BrandMark } from '@/components/layout/BrandMark';

interface AuthDialogProps {
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultTab?: 'login' | 'register';
}

const copy = {
  login: {
    title: 'Sign in to DocAsk',
    description: 'Use the email and password you registered with.',
  },
  register: {
    title: 'Create your DocAsk account',
    description: 'Your documents and conversations are private to your account.',
  },
};

export function AuthDialog({ children, open, onOpenChange, defaultTab = 'login' }: AuthDialogProps) {
  const [activeTab, setActiveTab] = React.useState<'login' | 'register'>(defaultTab);

  React.useEffect(() => {
    if (open) {
      setActiveTab(defaultTab);
    }
  }, [open, defaultTab]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoading(true);

    try {
      const response = await apiClient.post<{ token: string, user: { id: string, email: string } }>('/auth/login', { email, password });
      login(response.token, response.user.id);
      toast({ title: 'Welcome back' });
      if (onOpenChange) onOpenChange(false);
    } catch (error: any) {
      // The API client reports any 401 as "Unauthorized"; for sign-in that means wrong credentials.
      const message = error?.message === 'Unauthorized'
        ? "That email and password don't match an account. Check them and try again."
        : error?.message || 'Check your email and password and try again.';
      toast({
        title: 'Sign-in failed',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoading(true);

    try {
      const response = await apiClient.post<{ token: string, user: { id: string, email: string } }>('/auth/register', { email, password });
      login(response.token, response.user.id);
      toast({ title: 'Account created', description: 'Upload a PDF to start asking questions.' });
      if (onOpenChange) onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Couldn't create your account",
        description: error.message || 'Try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const passwordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      aria-label={showPassword ? 'Hide password' : 'Show password'}
      aria-pressed={showPassword}
      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="gap-0 bg-card p-6 sm:max-w-[420px] sm:rounded-xl sm:p-7">
        <DialogHeader className="space-y-0 text-left">
          <BrandMark className="mb-5 h-8 w-8" />
          <DialogTitle className="font-condensed text-[1.625rem] font-semibold leading-tight tracking-[-0.02em]">
            {copy[activeTab].title}
          </DialogTitle>
          <DialogDescription className="pt-1.5">{copy[activeTab].description}</DialogDescription>
        </DialogHeader>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'login' | 'register')} className="mt-6 w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login" className="data-[state=active]:bg-card data-[state=active]:ring-1 data-[state=active]:ring-border">Sign in</TabsTrigger>
            <TabsTrigger value="register" className="data-[state=active]:bg-card data-[state=active]:ring-1 data-[state=active]:ring-border">Register</TabsTrigger>
          </TabsList>

          <TabsContent value="login" className="mt-0">
            <form onSubmit={handleLogin} className="space-y-4 pt-5">
              <div className="space-y-2">
                <Label htmlFor="login-email">Email</Label>
                <Input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} className="h-11 bg-card" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} className="h-11 bg-card pr-10" />
                  {passwordToggle}
                </div>
              </div>
              <Button type="submit" className="h-11 w-full" disabled={isLoading}>
                {isLoading ? <Loader2 className="animate-spin" /> : null}
                Sign in
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="register" className="mt-0">
            <form onSubmit={handleRegister} className="space-y-4 pt-5">
              <div className="space-y-2">
                <Label htmlFor="register-email">Email</Label>
                <Input id="register-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} className="h-11 bg-card" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="register-password">Password</Label>
                <div className="relative">
                  <Input id="register-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={8} aria-describedby="register-password-hint" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} className="h-11 bg-card pr-10" />
                  {passwordToggle}
                </div>
                <p id="register-password-hint" className="text-xs text-muted-foreground">At least 8 characters.</p>
              </div>
              <Button type="submit" className="h-11 w-full" disabled={isLoading}>
                {isLoading ? <Loader2 className="animate-spin" /> : null}
                Create account
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
