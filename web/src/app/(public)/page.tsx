"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { useSession } from "@/components/session/session-provider";

export default function HomePage() {
  const router = useRouter();
  const { loading, token, user } = useSession();

  useEffect(() => {
    if (loading) {
      return;
    }
    router.replace(token && user ? "/products" : "/login");
  }, [loading, token, user, router]);

  return (
    <LoadingScreen
      message={loading ? "Cargando sesión…" : "Redirigiendo…"}
    />
  );
}
