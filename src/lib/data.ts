export type Creation = {
  id: string
  title: string
  category: string
  date: string
  status: 'Ready' | 'In review' | 'Processing'
  image: string
  format: string
}

export const creations: Creation[] = [
  { id: 'AT-2408', title: 'Sculpted in motion', category: 'Editorial', date: '2026-11-21', status: 'Ready', image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=85', format: '4:5' },
  { id: 'AT-2407', title: 'The new uniform', category: 'E-commerce', date: '2026-11-20', status: 'Ready', image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85', format: '3:4' },
  { id: 'AT-2406', title: 'Soft geometry', category: 'Campaign', date: '2026-11-19', status: 'In review', image: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=85', format: '9:16' },
  { id: 'AT-2405', title: 'A study in texture', category: 'Editorial', date: '2026-11-18', status: 'Ready', image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85', format: '4:5' },
  { id: 'AT-2404', title: 'Objects of desire', category: 'Product', date: '2026-11-17', status: 'Ready', image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=85', format: '1:1' },
  { id: 'AT-2403', title: 'Between seasons', category: 'Campaign', date: '2026-11-15', status: 'Processing', image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85', format: '4:5' },
]

export const models = [
  { name: 'Mira', descriptor: 'Editorial · Female', tone: 'Warm olive', image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=85', tag: 'Saved model' },
  { name: 'Noah', descriptor: 'Contemporary · Male', tone: 'Deep neutral', image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=700&q=85', tag: 'Saved model' },
  { name: 'Anika', descriptor: 'Traditional · Female', tone: 'Golden beige', image: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=700&q=85', tag: 'Saved model' },
]
