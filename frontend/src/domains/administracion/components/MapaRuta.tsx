import { useEffect, useRef } from 'react'
import L from 'leaflet'
// cssCodeSplit está desactivado: el CSS de Leaflet se inyecta desde este chunk diferido para no
// sumarlo al CSS inicial de toda la app.
import leafletCss from 'leaflet/dist/leaflet.css?inline'
import type { PuntoRuta } from '../api'

// Teselas OSM: servicio sin SLA y con atribución obligatoria; cambiar por un proveedor pagado si crece el uso.
const TESELAS = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

export default function MapaRuta({ puntos }: { puntos: PuntoRuta[] }) {
  const contenedor = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!document.getElementById('leaflet-css')) {
      const estilo = document.createElement('style')
      estilo.id = 'leaflet-css'
      estilo.textContent = leafletCss
      document.head.appendChild(estilo)
    }
  }, [])

  useEffect(() => {
    if (!contenedor.current || puntos.length === 0) return
    const mapa = L.map(contenedor.current)
    L.tileLayer(TESELAS, { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa)
    const coords = puntos.map((p) => [p.latitud, p.longitud] as [number, number])
    L.polyline(coords, { color: '#0369a1', weight: 4 }).addTo(mapa)
    puntos.forEach((p, i) => {
      const ultimo = i === puntos.length - 1
      L.circleMarker(coords[i], { radius: ultimo ? 8 : 5, color: ultimo ? '#b91c1c' : '#0369a1', fillOpacity: 0.9 })
        .bindTooltip(new Date(p.registrado_en).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' }))
        .addTo(mapa)
    })
    mapa.fitBounds(L.latLngBounds(coords), { padding: [24, 24], maxZoom: 17 })
    return () => { mapa.remove() }
  }, [puntos])

  return <div ref={contenedor} className="h-80 w-full rounded-xl border border-slate-200 sm:h-[28rem]" aria-label="Mapa de la ruta del día" role="img" />
}
