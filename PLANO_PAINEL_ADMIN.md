# Plano de Execução — Admin Panel (Keycloak)

## Contexto
Sistema de gestão de funcionários integrado ao Keycloak.
Apenas usuários com a realmRole `adminGeral` podem acessar.
Funciona localmente na porta 3002.

## Variáveis de Ambiente
Crie o arquivo `.env.local` na raiz do projeto com:

```env
KEYCLOAK_URL=https://mutationally-viewier-rossie.ngrok-free.dev
KEYCLOAK_REALM=empresa-prototipo
KEYCLOAK_CLIENT_ID=admin-panel
KEYCLOAK_CLIENT_SECRET=GM4RHO3kAy97jrfcd6QwJfDX2mNhnKbL
NEXTAUTH_URL=http://localhost:3002
NEXTAUTH_SECRET=admin-panel-secret-local-2024
```

---

## Passo 1 — Criar o Projeto Next.js

```bash
npx create-next-app@latest admin-panel --typescript --tailwind --eslint --app --no-src-dir
cd admin-panel
npm install next-auth@beta
```

---

## Passo 2 — Criar o arquivo de configuração do NextAuth

**Arquivo:** `auth.ts` (na raiz do projeto)

```typescript
import NextAuth from "next-auth";
import Keycloak from "next-auth/providers/keycloak";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Keycloak({
      clientId: process.env.KEYCLOAK_CLIENT_ID!,
      clientSecret: process.env.KEYCLOAK_CLIENT_SECRET!,
      issuer: `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`,
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account && profile) {
        const p = profile as any;
        token.roles = p.realm_access?.roles ?? [];
      }
      return token;
    },
    async session({ session, token }) {
      (session as any).roles = token.roles ?? [];
      return session;
    },
  },
});
```

---

## Passo 3 — Criar o Route Handler do NextAuth

**Arquivo:** `app/api/auth/[...nextauth]/route.ts`

```typescript
import { handlers } from "@/auth";
export const { GET, POST } = handlers;
```

---

## Passo 4 — Criar o Middleware de Proteção

**Arquivo:** `middleware.ts` (na raiz do projeto)

```typescript
import { auth } from "@/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const { nextUrl, auth: session } = req as any;
  const isLoggedIn = !!session;
  const roles: string[] = (session as any)?.roles ?? [];
  const isAdminGeral = roles.includes("adminGeral");

  const isAuthPage = nextUrl.pathname.startsWith("/api/auth");
  const isAcessoNegado = nextUrl.pathname === "/acesso-negado";

  if (isAuthPage) return NextResponse.next();

  if (!isLoggedIn) {
    return NextResponse.redirect(new URL("/api/auth/signin", nextUrl));
  }

  if (!isAdminGeral && !isAcessoNegado) {
    return NextResponse.redirect(new URL("/acesso-negado", nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
```

---

## Passo 5 — Criar a Lib de Integração com a Keycloak Admin API

**Arquivo:** `lib/keycloak-admin.ts`

```typescript
const KEYCLOAK_URL = process.env.KEYCLOAK_URL!;
const REALM = process.env.KEYCLOAK_REALM!;
const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID!;
const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET!;

// Obtém token de serviço (service account)
async function getAdminToken(): Promise<string> {
  const res = await fetch(
    `${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
      cache: "no-store",
    }
  );
  const data = await res.json();
  return data.access_token;
}

// Lista todos os usuários
export async function listarUsuarios() {
  const token = await getAdminToken();
  const res = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/users?max=100`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  return res.json();
}

// Busca roles de um usuário
export async function buscarRolesUsuario(userId: string) {
  const token = await getAdminToken();
  const res = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}/role-mappings/realm`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  return res.json();
}

// Lista todas as roles do realm
export async function listarRoles() {
  const token = await getAdminToken();
  const res = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/roles`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  return res.json();
}

// Cria um novo usuário
export async function criarUsuario(dados: {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
  role: string;
}) {
  const token = await getAdminToken();

  // Cria o usuário
  const res = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      firstName: dados.firstName,
      lastName: dados.lastName,
      email: dados.email,
      username: dados.username,
      enabled: true,
      credentials: [
        { type: "password", value: dados.password, temporary: false },
      ],
    }),
  });

  if (!res.ok) {
    const erro = await res.text();
    throw new Error(`Erro ao criar usuário: ${erro}`);
  }

  // Pega o ID do usuário criado pelo header Location
  const location = res.headers.get("Location");
  const userId = location?.split("/").pop();
  if (!userId) throw new Error("Não foi possível obter o ID do usuário criado");

  // Atribui a role
  await atribuirRole(userId, dados.role, token);

  return userId;
}

// Edita um usuário existente
export async function editarUsuario(
  userId: string,
  dados: {
    firstName: string;
    lastName: string;
    email: string;
    role: string;
  }
) {
  const token = await getAdminToken();

  await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      firstName: dados.firstName,
      lastName: dados.lastName,
      email: dados.email,
    }),
  });

  // Remove roles antigas e atribui a nova
  const rolesAtuais = await buscarRolesUsuario(userId);
  const rolesToRemove = rolesAtuais.filter((r: any) =>
    ["operador", "gestor", "adminGeral"].includes(r.name)
  );

  if (rolesToRemove.length > 0) {
    await fetch(
      `${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}/role-mappings/realm`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(rolesToRemove),
      }
    );
  }

  await atribuirRole(userId, dados.role, token);
}

// Deleta um usuário
export async function deletarUsuario(userId: string) {
  const token = await getAdminToken();
  await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

// Função interna para atribuir role
async function atribuirRole(userId: string, roleName: string, token: string) {
  // Busca os detalhes da role pelo nome
  const roleRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/roles/${roleName}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const role = await roleRes.json();

  await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}/role-mappings/realm`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([role]),
    }
  );
}
```

---

## Passo 6 — Criar as Server Actions

**Arquivo:** `app/actions.ts`

```typescript
"use server";

import { revalidatePath } from "next/cache";
import {
  criarUsuario,
  editarUsuario,
  deletarUsuario,
} from "@/lib/keycloak-admin";
import { redirect } from "next/navigation";

export async function actionCriarUsuario(formData: FormData) {
  await criarUsuario({
    firstName: formData.get("firstName") as string,
    lastName: formData.get("lastName") as string,
    email: formData.get("email") as string,
    username: formData.get("username") as string,
    password: formData.get("password") as string,
    role: formData.get("role") as string,
  });
  revalidatePath("/");
  redirect("/");
}

export async function actionEditarUsuario(userId: string, formData: FormData) {
  await editarUsuario(userId, {
    firstName: formData.get("firstName") as string,
    lastName: formData.get("lastName") as string,
    email: formData.get("email") as string,
    role: formData.get("role") as string,
  });
  revalidatePath("/");
  redirect("/");
}

export async function actionDeletarUsuario(userId: string) {
  await deletarUsuario(userId);
  revalidatePath("/");
}
```

---

## Passo 7 — Página de Acesso Negado

**Arquivo:** `app/acesso-negado/page.tsx`

```typescript
import { signOut } from "@/auth";

export default function AcessoNegado() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded shadow text-center max-w-md">
        <h1 className="text-2xl font-bold text-red-600 mb-4">Acesso Negado</h1>
        <p className="text-gray-600 mb-6">
          Você não tem permissão para acessar este sistema.
          Apenas usuários com a role <strong>adminGeral</strong> podem entrar.
        </p>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="bg-red-600 text-white px-6 py-2 rounded hover:bg-red-700"
          >
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}
```

---

## Passo 8 — Página Principal (Listagem de Funcionários)

**Arquivo:** `app/page.tsx`

```typescript
import Link from "next/link";
import { listarUsuarios, buscarRolesUsuario } from "@/lib/keycloak-admin";
import { actionDeletarUsuario } from "./actions";
import { signOut } from "@/auth";

export default async function Home() {
  const usuarios = await listarUsuarios();

  const usuariosComRoles = await Promise.all(
    usuarios.map(async (u: any) => {
      const roles = await buscarRolesUsuario(u.id);
      const rolesPrincipais = roles
        .filter((r: any) => ["operador", "gestor", "adminGeral"].includes(r.name))
        .map((r: any) => r.name);
      return { ...u, rolesPrincipais };
    })
  );

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">
            Gestão de Funcionários
          </h1>
          <div className="flex gap-3">
            <Link
              href="/novo"
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              + Novo Funcionário
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700">
                Sair
              </button>
            </form>
          </div>
        </div>

        {/* Tabela */}
        <div className="bg-white rounded shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left p-4 font-semibold text-gray-600">Nome</th>
                <th className="text-left p-4 font-semibold text-gray-600">Username</th>
                <th className="text-left p-4 font-semibold text-gray-600">Email</th>
                <th className="text-left p-4 font-semibold text-gray-600">Role</th>
                <th className="text-left p-4 font-semibold text-gray-600">Status</th>
                <th className="text-left p-4 font-semibold text-gray-600">Ações</th>
              </tr>
            </thead>
            <tbody>
              {usuariosComRoles.map((u: any) => (
                <tr key={u.id} className="border-b hover:bg-gray-50">
                  <td className="p-4">{u.firstName} {u.lastName}</td>
                  <td className="p-4 text-gray-500">{u.username}</td>
                  <td className="p-4 text-gray-500">{u.email}</td>
                  <td className="p-4">
                    {u.rolesPrincipais.length > 0 ? (
                      u.rolesPrincipais.map((r: string) => (
                        <span
                          key={r}
                          className={`inline-block px-2 py-1 rounded text-xs font-medium mr-1 ${
                            r === "adminGeral"
                              ? "bg-purple-100 text-purple-700"
                              : r === "gestor"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {r}
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-400 text-xs">sem role</span>
                    )}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-block px-2 py-1 rounded text-xs ${
                        u.enabled
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {u.enabled ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <Link
                        href={`/editar/${u.id}`}
                        className="text-blue-600 hover:underline text-sm"
                      >
                        Editar
                      </Link>
                      <form
                        action={async () => {
                          "use server";
                          await actionDeletarUsuario(u.id);
                        }}
                      >
                        <button
                          type="submit"
                          className="text-red-600 hover:underline text-sm"
                          onClick={() => confirm("Confirma exclusão?")}
                        >
                          Excluir
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
```

---

## Passo 9 — Página de Novo Funcionário

**Arquivo:** `app/novo/page.tsx`

```typescript
import { actionCriarUsuario } from "../actions";

export default function NovoFuncionario() {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-8">
      <div className="bg-white rounded shadow p-8 w-full max-w-lg">
        <h1 className="text-xl font-bold mb-6 text-gray-800">Novo Funcionário</h1>
        <form action={actionCriarUsuario} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nome
              </label>
              <input
                name="firstName"
                required
                className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sobrenome
              </label>
              <input
                name="lastName"
                required
                className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Username
            </label>
            <input
              name="username"
              required
              className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              name="email"
              type="email"
              required
              className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Senha
            </label>
            <input
              name="password"
              type="password"
              required
              className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role
            </label>
            <select
              name="role"
              required
              className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selecione...</option>
              <option value="operador">Operador</option>
              <option value="gestor">Gestor</option>
              <option value="adminGeral">Admin Geral</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 text-sm"
            >
              Criar Funcionário
            </button>
            <a
              href="/"
              className="bg-gray-200 text-gray-700 px-6 py-2 rounded hover:bg-gray-300 text-sm"
            >
              Cancelar
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}
```

---

## Passo 10 — Página de Editar Funcionário

**Arquivo:** `app/editar/[id]/page.tsx`

```typescript
import { listarUsuarios, buscarRolesUsuario } from "@/lib/keycloak-admin";
import { actionEditarUsuario } from "../../actions";
import { notFound } from "next/navigation";

export default async function EditarFuncionario({
  params,
}: {
  params: { id: string };
}) {
  const usuarios = await listarUsuarios();
  const usuario = usuarios.find((u: any) => u.id === params.id);
  if (!usuario) notFound();

  const roles = await buscarRolesUsuario(params.id);
  const rolePrincipal = roles.find((r: any) =>
    ["operador", "gestor", "adminGeral"].includes(r.name)
  );

  const action = actionEditarUsuario.bind(null, params.id);

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-8">
      <div className="bg-white rounded shadow p-8 w-full max-w-lg">
        <h1 className="text-xl font-bold mb-6 text-gray-800">
          Editar Funcionário
        </h1>
        <form action={action} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nome
              </label>
              <input
                name="firstName"
                defaultValue={usuario.firstName}
                required
                className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sobrenome
              </label>
              <input
                name="lastName"
                defaultValue={usuario.lastName}
                required
                className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              name="email"
              type="email"
              defaultValue={usuario.email}
              required
              className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role
            </label>
            <select
              name="role"
              defaultValue={rolePrincipal?.name ?? ""}
              required
              className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selecione...</option>
              <option value="operador">Operador</option>
              <option value="gestor">Gestor</option>
              <option value="adminGeral">Admin Geral</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 text-sm"
            >
              Salvar Alterações
            </button>
            <a
              href="/"
              className="bg-gray-200 text-gray-700 px-6 py-2 rounded hover:bg-gray-300 text-sm"
            >
              Cancelar
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}
```

---

## Passo 11 — Ajustar o next.config.js

**Arquivo:** `next.config.ts`

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3002"],
    },
  },
};

export default nextConfig;
```

---

## Passo 12 — Rodar o Projeto

```bash
npm run dev -- --port 3002
```

Acesse: http://localhost:3002

---

## Resumo dos Arquivos a Criar

| Arquivo | Descrição |
|---------|-----------|
| `.env.local` | Variáveis de ambiente |
| `auth.ts` | Configuração NextAuth + extração de roles |
| `middleware.ts` | Proteção de rotas por role |
| `app/api/auth/[...nextauth]/route.ts` | Route handler NextAuth |
| `lib/keycloak-admin.ts` | Funções da Admin API do Keycloak |
| `app/actions.ts` | Server Actions (criar, editar, deletar) |
| `app/page.tsx` | Listagem de funcionários |
| `app/novo/page.tsx` | Formulário de criação |
| `app/editar/[id]/page.tsx` | Formulário de edição |
| `app/acesso-negado/page.tsx` | Página de acesso negado |
| `next.config.ts` | Configuração do Next.js |

---

## Observações Importantes para o Claude Code

1. Instalar dependências antes de criar os arquivos: `npm install next-auth@beta`
2. O projeto usa Next.js App Router com TypeScript e Tailwind (já configurados pelo create-next-app)
3. Todos os dados vêm direto do Keycloak — não há banco de dados local
4. As Server Actions usam `"use server"` no topo do arquivo
5. O middleware roda em toda rota exceto assets estáticos
6. A porta do projeto é 3002 para não conflitar com os outros sistemas