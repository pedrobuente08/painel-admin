import { listarUsuarios, buscarRolesUsuario } from "@/lib/keycloak-admin";
import { actionEditarUsuario } from "../../actions";
import { notFound } from "next/navigation";

export default async function EditarFuncionario({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const usuarios = await listarUsuarios();
  const usuario = usuarios.find((u: any) => u.id === id);
  if (!usuario) notFound();

  const roles = await buscarRolesUsuario(id);
  const rolePrincipal = roles.find((r: any) =>
    ["operador", "gestor", "adminGeral"].includes(r.name)
  );

  const action = actionEditarUsuario.bind(null, id);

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