"use client";

import React, { useState } from "react";
import { Database, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (userId: string, email: string) => void;
}

export function AuthModal({ onClose, onAuthenticated }: AuthModalProps) {
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setLoading(true);
    setError(null);
    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      if (data.user) {
        onAuthenticated(data.user.id, data.user.email ?? email.trim());
      }
    } catch {
      setError("Não foi possível conectar ao Supabase.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Entrar no Modo Pessoal</DialogTitle>
              <DialogDescription>
                Acesse os dados reais da sua garagem
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {!configured ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
              <Database className="h-4 w-4" />
              Supabase ainda não configurado neste ambiente
            </div>
            <p className="leading-relaxed">
              O aplicativo está rodando em <strong>Modo Demo</strong> (com
              salvamento local no navegador). Para ativar o Modo Pessoal:
            </p>
            <ol className="list-inside list-decimal space-y-1 text-slate-500 dark:text-slate-400">
              <li>
                Execute <code className="text-blue-600 dark:text-sky-400">supabase/schema.sql</code>{" "}
                no SQL Editor do Supabase.
              </li>
              <li>
                Crie seu usuário em Authentication → Users no painel do Supabase.
              </li>
              <li>
                Defina <code className="text-blue-600 dark:text-sky-400">NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
                <code className="text-blue-600 dark:text-sky-400">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                no <code className="text-blue-600 dark:text-sky-400">.env.local</code>.
              </li>
            </ol>
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto"
              >
                Continuar no Modo Demo
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                E-mail do proprietário
              </label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Senha
              </label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto"
              >
                {loading ? "Entrando..." : "Entrar"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
