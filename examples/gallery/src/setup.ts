import { reatomOpentelemetry } from '@reatom/opentelemetry'

if (import.meta.env.DEV && false) {
  const otel = reatomOpentelemetry({
    name: 'gallery',
    serviceName: 'gallery',
    environment: import.meta.env.MODE,
    keepRecords: true,
  })
  const { ADMIN_FRAME, connectAdmin, mountAdminView } =
    await import('@reatom/admin')
  const host = document.createElement('div')
  document.body.append(host)
  const connection = connectAdmin(otel, { host, localValues: true })
  const unmount = ADMIN_FRAME.run(() =>
    mountAdminView(host, connection.admin, connection, {
      floating: true,
    }),
  )

  import.meta.hot?.dispose(() => {
    unmount()
    connection.dispose()
    host.remove()
    otel.dispose()
  })
}
