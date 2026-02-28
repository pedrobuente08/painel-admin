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