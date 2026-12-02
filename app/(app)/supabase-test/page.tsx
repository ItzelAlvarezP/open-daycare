import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { createClient } from '@/utils/supabase/server'

async function TodoList() {
  // La sesión se lee en request time: evita prerenderizar el cliente Auth.
  await connection()
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: todos } = await supabase.from('todos').select()

  return (
    <ul>
      {todos?.map((todo) => (
        <li key={todo.id}>{todo.name}</li>
      ))}
    </ul>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <TodoList />
    </Suspense>
  )
}
