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