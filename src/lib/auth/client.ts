"use client";

import { createAuthClient } from "@neon/auth/next";

/** Cliente do Neon Auth no navegador (usado só para o login com Google). */
export const authClient = createAuthClient();
