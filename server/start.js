import { campusServer } from './http.js'
import { localStore } from './storage/local.js'

const store = localStore('data/campus.sqlite')
const server = campusServer(process.env, store)
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () => {
  console.log(`Campus listo para ${process.env.CAMPUS_ORIGIN}`)
})
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => server.close(() => store.close()))
}
