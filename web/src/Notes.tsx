import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Card, Flex, Heading, SelectField, Text, TextField } from "@aws-amplify/ui-react";
import { addNote, deleteNote, listNotes, type Note } from "./amplify";

export function Notes({ email, onSignOut }: { email?: string; onSignOut: () => void }) {
  const [notes, setNotes] = useState<Note[]>();
  const [error, setError] = useState<string>();

  async function attempt(action: () => Promise<void>) {
    try {
      setError(undefined);
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    }
  }

  useEffect(() => {
    void attempt(async () => setNotes(await listNotes()));
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void attempt(async () => {
      const note = await addNote({ beer: String(data.get("beer")), rating: Number(data.get("rating")) });
      setNotes((current = []) => [note, ...current]);
      form.reset();
    });
  }

  return (
    <Flex as="main" direction="column" maxWidth="40rem" margin="0 auto" padding="2rem 1rem">
      <Flex justifyContent="space-between" alignItems="center">
        <Heading level={1} fontSize="2rem">Tasting notes</Heading>
        <Button size="small" onClick={onSignOut}>Sign out</Button>
      </Flex>
      {email && <Text>Signed in as {email}</Text>}
      {error && <Alert variation="error">{error}</Alert>}

      <Flex as="form" onSubmit={submit} alignItems="flex-end" wrap="wrap">
        <TextField name="beer" label="Beer" required maxLength={100} flex="1" />
        <SelectField name="rating" label="Rating" defaultValue="3">
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
        </SelectField>
        <Button type="submit" variation="primary">Add</Button>
      </Flex>

      {notes?.length === 0 && <Text>No notes yet. Add your first beer.</Text>}
      {notes?.map((note) => (
        <Card key={note.id} as="article" variation="outlined">
          <Flex justifyContent="space-between" alignItems="center">
            <Text><strong>{note.beer}</strong> {note.rating}/5</Text>
            <Button
              size="small"
              ariaLabel={`Delete ${note.beer}`}
              onClick={() => void attempt(async () => {
                await deleteNote(note.id);
                setNotes((current = []) => current.filter(({ id }) => id !== note.id));
              })}
            >
              Delete
            </Button>
          </Flex>
        </Card>
      ))}
    </Flex>
  );
}
