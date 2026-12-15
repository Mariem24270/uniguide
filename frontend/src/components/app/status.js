// Statuts du diagnostic (mêmes règles que le backend, cf. student/diagnosis.py).
export const statusStyles = {
  priority: { label: 'Prioritaire', badge: 'bg-rose text-danger ring-danger/15', bar: 'bg-coral', dot: 'bg-danger' },
  watch: { label: 'À surveiller', badge: 'bg-honey/70 text-[#6f5408] ring-honey-600/20', bar: 'bg-sun-600', dot: 'bg-honey-600' },
  strong: { label: 'Solide', badge: 'bg-sage text-sage-600 ring-sage-600/15', bar: 'bg-forest-500', dot: 'bg-sage-600' },
  no_data: { label: 'Pas de note', badge: 'bg-ink/5 text-muted ring-ink/5', bar: 'bg-forest-900/15', dot: 'bg-subtle' },
}

export const confidenceLabels = { low: 'Fiabilité faible', medium: 'Fiabilité moyenne', high: 'Fiabilité bonne' }

export const trendLabels = { up: 'En progression', down: 'En baisse', stable: 'Stable' }
