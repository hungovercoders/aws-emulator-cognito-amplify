import { Amplify } from "aws-amplify";
import { del, get, post } from "aws-amplify/api";
import { fetchAuthSession } from "aws-amplify/auth";

const env = import.meta.env;
const absolute = (url: string) => new URL(url, window.location.origin).href;

Amplify.configure(
  {
    Auth: {
      Cognito: {
        userPoolId: env.VITE_USER_POOL_ID,
        userPoolClientId: env.VITE_USER_POOL_CLIENT_ID,
        loginWith: { email: true },
        ...(env.VITE_USER_POOL_ENDPOINT && { userPoolEndpoint: absolute(env.VITE_USER_POOL_ENDPOINT) }),
      },
    },
    API: { REST: { notes: { endpoint: absolute(env.VITE_API_URL) } } },
  },
  {
    // Every API call carries the signed-in user's access token; Amplify refreshes it as needed.
    API: {
      REST: {
        headers: async (): Promise<Record<string, string>> => {
          const token = (await fetchAuthSession()).tokens?.accessToken;
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
      },
    },
  },
);

export interface Note {
  id: string;
  beer: string;
  rating: number;
  created_at: string;
}

const apiName = "notes";

export async function listNotes(): Promise<Note[]> {
  const { body } = await get({ apiName, path: "/notes" }).response;
  return ((await body.json()) as unknown as { notes: Note[] }).notes;
}

export async function addNote(note: { beer: string; rating: number }): Promise<Note> {
  const { body } = await post({ apiName, path: "/notes", options: { body: note } }).response;
  return (await body.json()) as unknown as Note;
}

export async function deleteNote(id: string): Promise<void> {
  await del({ apiName, path: `/notes/${encodeURIComponent(id)}` }).response;
}
