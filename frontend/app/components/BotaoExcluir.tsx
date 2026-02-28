"use client";

import { actionDeletarUsuario } from "../actions";

export default function BotaoExcluir({ userId }: { userId: string }) {
  async function handleDelete() {
    if (!confirm("Confirma exclusão?")) return;
    await actionDeletarUsuario(userId);
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      className="text-red-600 hover:underline text-sm"
    >
      Excluir
    </button>
  );
}
