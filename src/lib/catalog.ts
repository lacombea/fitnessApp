import type { EquipmentKey, FieldKey } from './types'

// Catalogue de départ, validé ensemble. Tout est modifiable depuis l'app.

interface SeedMovement {
  name: string
  fields: FieldKey[]
  equipments: EquipmentKey[]
  defaultEquipment?: EquipmentKey
  loadPerHand?: boolean
}
interface SeedFamily {
  name: string
  movements: SeedMovement[]
}

export const SEED_CATALOG: SeedFamily[] = [
  {
    name: 'Ergos',
    movements: [
      { name: 'Rameur', fields: ['distance', 'time', 'pace500'], equipments: ['ergo'] },
      { name: 'SkiErg', fields: ['distance', 'time', 'pace500'], equipments: ['ergo'] },
      { name: 'Assault bike', fields: ['distance', 'time', 'watts'], equipments: ['ergo'] },
      { name: 'Machine à monter les marches', fields: ['time', 'level'], equipments: ['machine'] }
    ]
  },
  {
    name: 'Squat',
    movements: [
      { name: 'Squat', fields: ['reps', 'load'], equipments: ['barbell'] },
      { name: 'Goblet squat', fields: ['reps', 'load'], equipments: ['kb', 'db'], defaultEquipment: 'kb' }
    ]
  },
  {
    name: 'Wall ball',
    movements: [
      { name: 'Wall ball', fields: ['reps', 'load'], equipments: ['wallball'] },
      { name: 'Wall ball no squat', fields: ['reps', 'load'], equipments: ['wallball'] }
    ]
  },
  {
    name: 'Fentes',
    movements: [
      {
        name: 'Fentes avant',
        fields: ['reps', 'load'],
        equipments: ['bodyweight', 'barbell', 'kb', 'db', 'sandbag'],
        defaultEquipment: 'kb'
      },
      {
        name: 'Fentes marchées',
        fields: ['load', 'distance', 'time'],
        equipments: ['bodyweight', 'sandbag', 'kb', 'db', 'barbell'],
        defaultEquipment: 'sandbag'
      },
      {
        name: 'Fentes bulgares',
        fields: ['reps', 'load'],
        equipments: ['bodyweight', 'kb', 'db', 'barbell'],
        defaultEquipment: 'kb'
      },
      {
        name: 'Step up',
        fields: ['reps', 'load', 'boxHeight'],
        equipments: ['bodyweight', 'kb', 'db', 'barbell'],
        defaultEquipment: 'kb'
      }
    ]
  },
  {
    name: 'Charnière',
    movements: [
      { name: 'Hip thrust', fields: ['reps', 'load'], equipments: ['barbell'] },
      {
        name: 'Deadlift',
        fields: ['reps', 'load'],
        equipments: ['barbell', 'kb', 'db'],
        defaultEquipment: 'barbell'
      }
    ]
  },
  {
    name: 'Jambes isolées',
    movements: [{ name: 'Leg extension', fields: ['reps', 'load'], equipments: ['machine'] }]
  },
  {
    name: 'Pousser',
    movements: [
      {
        name: 'Strict press',
        fields: ['reps', 'load'],
        equipments: ['barbell', 'db', 'kb'],
        defaultEquipment: 'barbell'
      },
      { name: 'HRPU', fields: ['reps'], equipments: ['bodyweight'] }
    ]
  },
  {
    name: 'Tirer',
    movements: [
      { name: 'Tirage vertical', fields: ['reps', 'load'], equipments: ['machine'] },
      { name: 'Pendlay row', fields: ['reps', 'load'], equipments: ['barbell'] },
      { name: 'Gorilla row', fields: ['reps', 'load'], equipments: ['kb'] }
    ]
  },
  {
    name: 'Hyrox / transport',
    movements: [
      { name: 'Sled push', fields: ['load', 'distance', 'time'], equipments: ['sled'] },
      { name: 'Sled pull', fields: ['load', 'distance', 'time'], equipments: ['sled'] },
      {
        name: 'Farmer carry',
        fields: ['load', 'distance', 'time'],
        equipments: ['kb', 'db'],
        defaultEquipment: 'kb',
        loadPerHand: true
      },
      { name: 'Burpee broad jumps', fields: ['distance', 'time'], equipments: ['bodyweight'] }
    ]
  }
]
