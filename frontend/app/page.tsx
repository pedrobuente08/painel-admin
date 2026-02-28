import Link from "next/link";
import { listarUsuarios, buscarRolesUsuario } from "@/lib/keycloak-admin";
import { signOut } from "@/auth";
import BotaoExcluir from "./components/BotaoExcluir";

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
                      <BotaoExcluir userId={u.id} />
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