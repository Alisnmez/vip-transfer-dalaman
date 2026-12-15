// New normal GBP tariffs approved by the owner on 2026-12-06. Not historical selling prices.
// Active campaign/coupon final fares are supplied by the central backend quote API.
// Prices are per vehicle, not per passenger. Round trip is exactly 2 x one way.
export const transferVehicles = [
  {
    "id": "taxi",
    "name": "PRIVATE TAXI",
    "maxPassengers": 3,
    "maxLuggage": 3
  },
  {
    "id": "vip-minivan",
    "name": "PRIVATE VIP MINIVAN",
    "maxPassengers": 5,
    "maxLuggage": 6
  },
  {
    "id": "premium-vip-minivan",
    "name": "PRIVATE PREMIUM VIP MINIVAN",
    "maxPassengers": 5,
    "maxLuggage": 6
  },
  {
    "id": "maybach",
    "name": "PRIVATE MERCEDES MAYBACH VAN",
    "maxPassengers": 5,
    "maxLuggage": 4
  },
  {
    "id": "maybach-plus",
    "name": "PRIVATE MERCEDES MAYBACH +",
    "maxPassengers": 5,
    "maxLuggage": 4
  },
  {
    "id": "minibus",
    "name": "PRIVATE MINIBUS",
    "maxPassengers": 12,
    "maxLuggage": null
  },
  {
    "id": "vip-minibus",
    "name": "PRIVATE VIP MINIBUS",
    "maxPassengers": 9,
    "maxLuggage": null
  },
  {
    "id": "vip-minibus-long",
    "name": "PRIVATE VIP MINIBUS LONG",
    "maxPassengers": 16,
    "maxLuggage": null
  },
  {
    "id": "minibus-long",
    "name": "PRIVATE MINIBUS LONG",
    "maxPassengers": 16,
    "maxLuggage": null
  }
] as const

export const transferPrices = [
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "taxi",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "maybach",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "minibus",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "minibus-long",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "taxi",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 57.5,
    "roundTrip": 115.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "maybach",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 81.5,
    "roundTrip": 163.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "minibus",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 110.0,
    "roundTrip": 220.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "minibus-long",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "taxi",
    "oneWay": 65.5,
    "roundTrip": 131.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "maybach",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 102.5,
    "roundTrip": 205.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "minibus",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 134.5,
    "roundTrip": 269.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "taxi",
    "oneWay": 65.5,
    "roundTrip": 131.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "maybach",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 102.5,
    "roundTrip": 205.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "minibus",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 134.5,
    "roundTrip": 269.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "taxi",
    "oneWay": 65.5,
    "roundTrip": 131.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "vip-minivan",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "maybach",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "maybach-plus",
    "oneWay": 102.5,
    "roundTrip": 205.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "minibus",
    "oneWay": 94.5,
    "roundTrip": 189.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "vip-minibus",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "vip-minibus-long",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "taxi",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "vip-minivan",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "maybach",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "maybach-plus",
    "oneWay": 155.0,
    "roundTrip": 310.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "minibus",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "vip-minibus",
    "oneWay": 124.5,
    "roundTrip": 249.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "vip-minibus-long",
    "oneWay": 174.5,
    "roundTrip": 349.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "minibus-long",
    "oneWay": 124.5,
    "roundTrip": 249.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "taxi",
    "oneWay": 23.5,
    "roundTrip": 47.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "vip-minivan",
    "oneWay": 27.5,
    "roundTrip": 55.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 32.5,
    "roundTrip": 65.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "maybach",
    "oneWay": 40.0,
    "roundTrip": 80.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "maybach-plus",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "minibus",
    "oneWay": 37.5,
    "roundTrip": 75.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "vip-minibus",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "vip-minibus-long",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "minibus-long",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "taxi",
    "oneWay": 32.0,
    "roundTrip": 64.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "vip-minivan",
    "oneWay": 34.5,
    "roundTrip": 69.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 40.0,
    "roundTrip": 80.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "maybach",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "maybach-plus",
    "oneWay": 60.5,
    "roundTrip": 121.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "minibus",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "vip-minibus",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "vip-minibus-long",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "minibus-long",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "taxi",
    "oneWay": 26.5,
    "roundTrip": 53.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "vip-minivan",
    "oneWay": 30.0,
    "roundTrip": 60.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 40.0,
    "roundTrip": 80.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "maybach",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "maybach-plus",
    "oneWay": 60.5,
    "roundTrip": 121.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "minibus",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "vip-minibus",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "vip-minibus-long",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "minibus-long",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 86.5,
    "roundTrip": 173.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "taxi",
    "oneWay": 39.0,
    "roundTrip": 78.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "vip-minivan",
    "oneWay": 40.0,
    "roundTrip": 80.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "maybach",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "maybach-plus",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "minibus",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "vip-minibus",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "vip-minibus-long",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "minibus-long",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "taxi",
    "oneWay": 39.0,
    "roundTrip": 78.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "vip-minivan",
    "oneWay": 40.0,
    "roundTrip": 80.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "maybach",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "maybach-plus",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "minibus",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "vip-minibus",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "vip-minibus-long",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "minibus-long",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 57.5,
    "roundTrip": 115.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 80.0,
    "roundTrip": 160.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 92.0,
    "roundTrip": 184.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 124.5,
    "roundTrip": 249.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "taxi",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "vip-minivan",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "maybach",
    "oneWay": 124.5,
    "roundTrip": 249.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "maybach-plus",
    "oneWay": 165.5,
    "roundTrip": 331.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "minibus",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "vip-minibus",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "vip-minibus-long",
    "oneWay": 210.0,
    "roundTrip": 420.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "minibus-long",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Kas",
    "vehicleId": "taxi",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Kas",
    "vehicleId": "vip-minivan",
    "oneWay": 94.5,
    "roundTrip": 189.0
  },
  {
    "destination": "Kas",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 130.0,
    "roundTrip": 260.0
  },
  {
    "destination": "Kas",
    "vehicleId": "maybach",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Kas",
    "vehicleId": "maybach-plus",
    "oneWay": 186.5,
    "roundTrip": 373.0
  },
  {
    "destination": "Kas",
    "vehicleId": "minibus",
    "oneWay": 174.5,
    "roundTrip": 349.0
  },
  {
    "destination": "Kas",
    "vehicleId": "vip-minibus",
    "oneWay": 220.0,
    "roundTrip": 440.0
  },
  {
    "destination": "Kas",
    "vehicleId": "vip-minibus-long",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Kas",
    "vehicleId": "minibus-long",
    "oneWay": 220.0,
    "roundTrip": 440.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "taxi",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "maybach",
    "oneWay": 74.5,
    "roundTrip": 149.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "maybach-plus",
    "oneWay": 86.5,
    "roundTrip": 173.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "minibus",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "vip-minibus",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "vip-minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "minibus-long",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Datça",
    "vehicleId": "taxi",
    "oneWay": 107.5,
    "roundTrip": 215.0
  },
  {
    "destination": "Datça",
    "vehicleId": "vip-minivan",
    "oneWay": 110.0,
    "roundTrip": 220.0
  },
  {
    "destination": "Datça",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Datça",
    "vehicleId": "maybach",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Datça",
    "vehicleId": "maybach-plus",
    "oneWay": 207.5,
    "roundTrip": 415.0
  },
  {
    "destination": "Datça",
    "vehicleId": "minibus",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Datça",
    "vehicleId": "vip-minibus",
    "oneWay": 220.0,
    "roundTrip": 440.0
  },
  {
    "destination": "Datça",
    "vehicleId": "vip-minibus-long",
    "oneWay": 300.0,
    "roundTrip": 600.0
  },
  {
    "destination": "Datça",
    "vehicleId": "minibus-long",
    "oneWay": 220.0,
    "roundTrip": 440.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "taxi",
    "oneWay": 86.5,
    "roundTrip": 173.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "vip-minivan",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "maybach",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "maybach-plus",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "minibus",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "vip-minibus",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "vip-minibus-long",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "minibus-long",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "taxi",
    "oneWay": 81.5,
    "roundTrip": 163.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "vip-minivan",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 114.5,
    "roundTrip": 229.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "maybach",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "maybach-plus",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "minibus",
    "oneWay": 114.5,
    "roundTrip": 229.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "vip-minibus",
    "oneWay": 170.0,
    "roundTrip": 340.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "vip-minibus-long",
    "oneWay": 244.5,
    "roundTrip": 489.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "minibus-long",
    "oneWay": 170.0,
    "roundTrip": 340.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "taxi",
    "oneWay": 86.5,
    "roundTrip": 173.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "vip-minivan",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "maybach",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "maybach-plus",
    "oneWay": 144.5,
    "roundTrip": 289.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "minibus",
    "oneWay": 130.0,
    "roundTrip": 260.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "vip-minibus",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "vip-minibus-long",
    "oneWay": 224.5,
    "roundTrip": 449.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "minibus-long",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "taxi",
    "oneWay": 50.0,
    "roundTrip": 100.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "vip-minivan",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "maybach",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "maybach-plus",
    "oneWay": 113.0,
    "roundTrip": 226.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "minibus",
    "oneWay": 84.5,
    "roundTrip": 169.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "vip-minibus",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "vip-minibus-long",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "taxi",
    "oneWay": 97.0,
    "roundTrip": 194.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "vip-minivan",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "maybach",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "maybach-plus",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "minibus",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "vip-minibus",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "vip-minibus-long",
    "oneWay": 210.0,
    "roundTrip": 420.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "minibus-long",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "taxi",
    "oneWay": 86.5,
    "roundTrip": 173.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "vip-minivan",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 110.0,
    "roundTrip": 220.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "maybach",
    "oneWay": 140.0,
    "roundTrip": 280.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "maybach-plus",
    "oneWay": 165.5,
    "roundTrip": 331.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "minibus",
    "oneWay": 140.0,
    "roundTrip": 280.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "vip-minibus",
    "oneWay": 170.0,
    "roundTrip": 340.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "vip-minibus-long",
    "oneWay": 200.0,
    "roundTrip": 400.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "minibus-long",
    "oneWay": 170.0,
    "roundTrip": 340.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "taxi",
    "oneWay": 86.5,
    "roundTrip": 173.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "vip-minivan",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "maybach",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "maybach-plus",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "minibus",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "vip-minibus",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "vip-minibus-long",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "minibus-long",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "taxi",
    "oneWay": 86.5,
    "roundTrip": 173.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "vip-minivan",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "maybach",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "maybach-plus",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "minibus",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "vip-minibus",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "vip-minibus-long",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "minibus-long",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "taxi",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "vip-minivan",
    "oneWay": 44.5,
    "roundTrip": 89.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 54.5,
    "roundTrip": 109.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "maybach",
    "oneWay": 64.5,
    "roundTrip": 129.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "maybach-plus",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "minibus",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "vip-minibus",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "vip-minibus-long",
    "oneWay": 100.0,
    "roundTrip": 200.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "minibus-long",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "taxi",
    "oneWay": 73.5,
    "roundTrip": 147.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "taxi",
    "oneWay": 73.5,
    "roundTrip": 147.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "taxi",
    "oneWay": 63.0,
    "roundTrip": 126.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "taxi",
    "oneWay": 155.0,
    "roundTrip": 310.0
  },
  {
    "destination": "Lara",
    "vehicleId": "taxi",
    "oneWay": 168.0,
    "roundTrip": 336.0
  },
  {
    "destination": "Belek",
    "vehicleId": "taxi",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Side",
    "vehicleId": "taxi",
    "oneWay": 202.5,
    "roundTrip": 405.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "taxi",
    "oneWay": 189.0,
    "roundTrip": 378.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "taxi",
    "oneWay": 178.5,
    "roundTrip": 357.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "taxi",
    "oneWay": 207.5,
    "roundTrip": 415.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "taxi",
    "oneWay": 152.5,
    "roundTrip": 305.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "taxi",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "taxi",
    "oneWay": 226.0,
    "roundTrip": 452.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "taxi",
    "oneWay": 173.5,
    "roundTrip": 347.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "taxi",
    "oneWay": 255.0,
    "roundTrip": 510.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "taxi",
    "oneWay": 157.5,
    "roundTrip": 315.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "taxi",
    "oneWay": 139.0,
    "roundTrip": 278.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "taxi",
    "oneWay": 118.0,
    "roundTrip": 236.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "taxi",
    "oneWay": 136.5,
    "roundTrip": 273.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "taxi",
    "oneWay": 144.5,
    "roundTrip": 289.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "taxi",
    "oneWay": 126.0,
    "roundTrip": 252.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "taxi",
    "oneWay": 131.5,
    "roundTrip": 263.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "taxi",
    "oneWay": 136.5,
    "roundTrip": 273.0
  },
  {
    "destination": "Torba",
    "vehicleId": "taxi",
    "oneWay": 134.0,
    "roundTrip": 268.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "taxi",
    "oneWay": 142.0,
    "roundTrip": 284.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "taxi",
    "oneWay": 142.0,
    "roundTrip": 284.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "taxi",
    "oneWay": 147.0,
    "roundTrip": 294.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "taxi",
    "oneWay": 134.0,
    "roundTrip": 268.0
  },
  {
    "destination": "Oren",
    "vehicleId": "taxi",
    "oneWay": 136.5,
    "roundTrip": 273.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "taxi",
    "oneWay": 165.5,
    "roundTrip": 331.0
  },
  {
    "destination": "Didim",
    "vehicleId": "taxi",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "vip-minivan",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "vip-minivan",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "vip-minivan",
    "oneWay": 68.0,
    "roundTrip": 136.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "vip-minivan",
    "oneWay": 163.0,
    "roundTrip": 326.0
  },
  {
    "destination": "Lara",
    "vehicleId": "vip-minivan",
    "oneWay": 176.0,
    "roundTrip": 352.0
  },
  {
    "destination": "Belek",
    "vehicleId": "vip-minivan",
    "oneWay": 192.0,
    "roundTrip": 384.0
  },
  {
    "destination": "Side",
    "vehicleId": "vip-minivan",
    "oneWay": 213.0,
    "roundTrip": 426.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "vip-minivan",
    "oneWay": 197.0,
    "roundTrip": 394.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "vip-minivan",
    "oneWay": 189.0,
    "roundTrip": 378.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "vip-minivan",
    "oneWay": 218.0,
    "roundTrip": 436.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "vip-minivan",
    "oneWay": 160.5,
    "roundTrip": 321.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "vip-minivan",
    "oneWay": 263.0,
    "roundTrip": 526.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "vip-minivan",
    "oneWay": 236.5,
    "roundTrip": 473.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "vip-minivan",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "vip-minivan",
    "oneWay": 268.0,
    "roundTrip": 536.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "vip-minivan",
    "oneWay": 165.5,
    "roundTrip": 331.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "vip-minivan",
    "oneWay": 147.0,
    "roundTrip": 294.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "vip-minivan",
    "oneWay": 123.5,
    "roundTrip": 247.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "vip-minivan",
    "oneWay": 144.5,
    "roundTrip": 289.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "vip-minivan",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "vip-minivan",
    "oneWay": 131.5,
    "roundTrip": 263.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "vip-minivan",
    "oneWay": 139.0,
    "roundTrip": 278.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "vip-minivan",
    "oneWay": 144.5,
    "roundTrip": 289.0
  },
  {
    "destination": "Torba",
    "vehicleId": "vip-minivan",
    "oneWay": 139.0,
    "roundTrip": 278.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "vip-minivan",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "vip-minivan",
    "oneWay": 147.0,
    "roundTrip": 294.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "vip-minivan",
    "oneWay": 155.0,
    "roundTrip": 310.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "vip-minivan",
    "oneWay": 142.0,
    "roundTrip": 284.0
  },
  {
    "destination": "Oren",
    "vehicleId": "vip-minivan",
    "oneWay": 142.0,
    "roundTrip": 284.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "vip-minivan",
    "oneWay": 176.0,
    "roundTrip": 352.0
  },
  {
    "destination": "Didim",
    "vehicleId": "vip-minivan",
    "oneWay": 157.5,
    "roundTrip": 315.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 92.0,
    "roundTrip": 184.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 92.0,
    "roundTrip": 184.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 239.0,
    "roundTrip": 478.0
  },
  {
    "destination": "Lara",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 257.5,
    "roundTrip": 515.0
  },
  {
    "destination": "Belek",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 281.5,
    "roundTrip": 563.0
  },
  {
    "destination": "Side",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 310.5,
    "roundTrip": 621.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 276.0,
    "roundTrip": 552.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 321.0,
    "roundTrip": 642.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 236.5,
    "roundTrip": 473.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 384.0,
    "roundTrip": 768.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 347.0,
    "roundTrip": 694.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 268.0,
    "roundTrip": 536.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 392.0,
    "roundTrip": 784.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 242.0,
    "roundTrip": 484.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 215.5,
    "roundTrip": 431.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 178.5,
    "roundTrip": 357.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 210.5,
    "roundTrip": 421.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 221.0,
    "roundTrip": 442.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 192.0,
    "roundTrip": 384.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 202.5,
    "roundTrip": 405.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 210.5,
    "roundTrip": 421.0
  },
  {
    "destination": "Torba",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 205.0,
    "roundTrip": 410.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 218.0,
    "roundTrip": 436.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 215.5,
    "roundTrip": 431.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 226.0,
    "roundTrip": 452.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 207.5,
    "roundTrip": 415.0
  },
  {
    "destination": "Oren",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 207.5,
    "roundTrip": 415.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 255.0,
    "roundTrip": 510.0
  },
  {
    "destination": "Didim",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 231.5,
    "roundTrip": 463.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "maybach",
    "oneWay": 107.5,
    "roundTrip": 215.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "maybach",
    "oneWay": 107.5,
    "roundTrip": 215.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "maybach",
    "oneWay": 92.0,
    "roundTrip": 184.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "maybach",
    "oneWay": 271.0,
    "roundTrip": 542.0
  },
  {
    "destination": "Lara",
    "vehicleId": "maybach",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Belek",
    "vehicleId": "maybach",
    "oneWay": 315.5,
    "roundTrip": 631.0
  },
  {
    "destination": "Side",
    "vehicleId": "maybach",
    "oneWay": 350.0,
    "roundTrip": 700.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "maybach",
    "oneWay": 326.0,
    "roundTrip": 652.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "maybach",
    "oneWay": 310.5,
    "roundTrip": 621.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "maybach",
    "oneWay": 360.5,
    "roundTrip": 721.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "maybach",
    "oneWay": 265.5,
    "roundTrip": 531.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "maybach",
    "oneWay": 434.0,
    "roundTrip": 868.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "maybach",
    "oneWay": 392.0,
    "roundTrip": 784.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "maybach",
    "oneWay": 300.0,
    "roundTrip": 600.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "maybach",
    "oneWay": 442.0,
    "roundTrip": 884.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "maybach",
    "oneWay": 273.5,
    "roundTrip": 547.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "maybach",
    "oneWay": 242.0,
    "roundTrip": 484.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "maybach",
    "oneWay": 202.5,
    "roundTrip": 405.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "maybach",
    "oneWay": 236.5,
    "roundTrip": 473.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "maybach",
    "oneWay": 247.0,
    "roundTrip": 494.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "maybach",
    "oneWay": 218.0,
    "roundTrip": 436.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "maybach",
    "oneWay": 226.0,
    "roundTrip": 452.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "maybach",
    "oneWay": 236.5,
    "roundTrip": 473.0
  },
  {
    "destination": "Torba",
    "vehicleId": "maybach",
    "oneWay": 231.5,
    "roundTrip": 463.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "maybach",
    "oneWay": 247.0,
    "roundTrip": 494.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "maybach",
    "oneWay": 244.5,
    "roundTrip": 489.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "maybach",
    "oneWay": 255.0,
    "roundTrip": 510.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "maybach",
    "oneWay": 234.0,
    "roundTrip": 468.0
  },
  {
    "destination": "Oren",
    "vehicleId": "maybach",
    "oneWay": 234.0,
    "roundTrip": 468.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "maybach",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Didim",
    "vehicleId": "maybach",
    "oneWay": 260.5,
    "roundTrip": 521.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "maybach-plus",
    "oneWay": 136.5,
    "roundTrip": 273.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "maybach-plus",
    "oneWay": 136.5,
    "roundTrip": 273.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "maybach-plus",
    "oneWay": 113.0,
    "roundTrip": 226.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "maybach-plus",
    "oneWay": 300.0,
    "roundTrip": 600.0
  },
  {
    "destination": "Lara",
    "vehicleId": "maybach-plus",
    "oneWay": 323.5,
    "roundTrip": 647.0
  },
  {
    "destination": "Belek",
    "vehicleId": "maybach-plus",
    "oneWay": 350.0,
    "roundTrip": 700.0
  },
  {
    "destination": "Side",
    "vehicleId": "maybach-plus",
    "oneWay": 389.0,
    "roundTrip": 778.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "maybach-plus",
    "oneWay": 363.0,
    "roundTrip": 726.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "maybach-plus",
    "oneWay": 344.5,
    "roundTrip": 689.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "maybach-plus",
    "oneWay": 400.0,
    "roundTrip": 800.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "maybach-plus",
    "oneWay": 294.5,
    "roundTrip": 589.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "maybach-plus",
    "oneWay": 484.0,
    "roundTrip": 968.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "maybach-plus",
    "oneWay": 434.0,
    "roundTrip": 868.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "maybach-plus",
    "oneWay": 334.0,
    "roundTrip": 668.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "maybach-plus",
    "oneWay": 489.0,
    "roundTrip": 978.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "maybach-plus",
    "oneWay": 305.0,
    "roundTrip": 610.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "maybach-plus",
    "oneWay": 268.0,
    "roundTrip": 536.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "maybach-plus",
    "oneWay": 226.0,
    "roundTrip": 452.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "maybach-plus",
    "oneWay": 263.0,
    "roundTrip": 526.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "maybach-plus",
    "oneWay": 276.0,
    "roundTrip": 552.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "maybach-plus",
    "oneWay": 242.0,
    "roundTrip": 484.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "maybach-plus",
    "oneWay": 252.5,
    "roundTrip": 505.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "maybach-plus",
    "oneWay": 263.0,
    "roundTrip": 526.0
  },
  {
    "destination": "Torba",
    "vehicleId": "maybach-plus",
    "oneWay": 255.0,
    "roundTrip": 510.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "maybach-plus",
    "oneWay": 273.5,
    "roundTrip": 547.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "maybach-plus",
    "oneWay": 271.0,
    "roundTrip": 542.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "maybach-plus",
    "oneWay": 281.5,
    "roundTrip": 563.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "maybach-plus",
    "oneWay": 260.5,
    "roundTrip": 521.0
  },
  {
    "destination": "Oren",
    "vehicleId": "maybach-plus",
    "oneWay": 260.5,
    "roundTrip": 521.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "maybach-plus",
    "oneWay": 321.0,
    "roundTrip": 642.0
  },
  {
    "destination": "Didim",
    "vehicleId": "maybach-plus",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "minibus",
    "oneWay": 123.5,
    "roundTrip": 247.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "minibus",
    "oneWay": 123.5,
    "roundTrip": 247.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "minibus",
    "oneWay": 97.0,
    "roundTrip": 194.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "minibus",
    "oneWay": 263.0,
    "roundTrip": 526.0
  },
  {
    "destination": "Lara",
    "vehicleId": "minibus",
    "oneWay": 281.5,
    "roundTrip": 563.0
  },
  {
    "destination": "Belek",
    "vehicleId": "minibus",
    "oneWay": 307.5,
    "roundTrip": 615.0
  },
  {
    "destination": "Side",
    "vehicleId": "minibus",
    "oneWay": 339.0,
    "roundTrip": 678.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "minibus",
    "oneWay": 315.5,
    "roundTrip": 631.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "minibus",
    "oneWay": 302.5,
    "roundTrip": 605.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "minibus",
    "oneWay": 350.0,
    "roundTrip": 700.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "minibus",
    "oneWay": 257.5,
    "roundTrip": 515.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "minibus",
    "oneWay": 421.0,
    "roundTrip": 842.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "minibus",
    "oneWay": 381.5,
    "roundTrip": 763.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "minibus",
    "oneWay": 292.0,
    "roundTrip": 584.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "minibus",
    "oneWay": 428.5,
    "roundTrip": 857.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "minibus",
    "oneWay": 265.5,
    "roundTrip": 531.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "minibus",
    "oneWay": 234.0,
    "roundTrip": 468.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "minibus",
    "oneWay": 197.0,
    "roundTrip": 394.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "minibus",
    "oneWay": 228.5,
    "roundTrip": 457.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "minibus",
    "oneWay": 242.0,
    "roundTrip": 484.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "minibus",
    "oneWay": 210.5,
    "roundTrip": 421.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "minibus",
    "oneWay": 221.0,
    "roundTrip": 442.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "minibus",
    "oneWay": 231.5,
    "roundTrip": 463.0
  },
  {
    "destination": "Torba",
    "vehicleId": "minibus",
    "oneWay": 223.5,
    "roundTrip": 447.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "minibus",
    "oneWay": 239.0,
    "roundTrip": 478.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "minibus",
    "oneWay": 236.5,
    "roundTrip": 473.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "minibus",
    "oneWay": 247.0,
    "roundTrip": 494.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "minibus",
    "oneWay": 226.0,
    "roundTrip": 452.0
  },
  {
    "destination": "Oren",
    "vehicleId": "minibus",
    "oneWay": 228.5,
    "roundTrip": 457.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "minibus",
    "oneWay": 281.5,
    "roundTrip": 563.0
  },
  {
    "destination": "Didim",
    "vehicleId": "minibus",
    "oneWay": 252.5,
    "roundTrip": 505.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "vip-minibus",
    "oneWay": 144.5,
    "roundTrip": 289.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "vip-minibus",
    "oneWay": 144.5,
    "roundTrip": 289.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "vip-minibus",
    "oneWay": 113.0,
    "roundTrip": 226.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "vip-minibus",
    "oneWay": 331.5,
    "roundTrip": 663.0
  },
  {
    "destination": "Lara",
    "vehicleId": "vip-minibus",
    "oneWay": 355.0,
    "roundTrip": 710.0
  },
  {
    "destination": "Belek",
    "vehicleId": "vip-minibus",
    "oneWay": 386.5,
    "roundTrip": 773.0
  },
  {
    "destination": "Side",
    "vehicleId": "vip-minibus",
    "oneWay": 428.5,
    "roundTrip": 857.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "vip-minibus",
    "oneWay": 400.0,
    "roundTrip": 800.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "vip-minibus",
    "oneWay": 378.5,
    "roundTrip": 757.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "vip-minibus",
    "oneWay": 442.0,
    "roundTrip": 884.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "vip-minibus",
    "oneWay": 326.0,
    "roundTrip": 652.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "vip-minibus",
    "oneWay": 531.5,
    "roundTrip": 1063.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "vip-minibus",
    "oneWay": 478.5,
    "roundTrip": 957.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "vip-minibus",
    "oneWay": 368.0,
    "roundTrip": 736.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "vip-minibus",
    "oneWay": 539.0,
    "roundTrip": 1078.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "vip-minibus",
    "oneWay": 334.0,
    "roundTrip": 668.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "vip-minibus",
    "oneWay": 294.5,
    "roundTrip": 589.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "vip-minibus",
    "oneWay": 247.0,
    "roundTrip": 494.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "vip-minibus",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "vip-minibus",
    "oneWay": 305.0,
    "roundTrip": 610.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "vip-minibus",
    "oneWay": 265.5,
    "roundTrip": 531.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "vip-minibus",
    "oneWay": 278.5,
    "roundTrip": 557.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "vip-minibus",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Torba",
    "vehicleId": "vip-minibus",
    "oneWay": 281.5,
    "roundTrip": 563.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "vip-minibus",
    "oneWay": 302.5,
    "roundTrip": 605.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "vip-minibus",
    "oneWay": 297.0,
    "roundTrip": 594.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "vip-minibus",
    "oneWay": 310.5,
    "roundTrip": 621.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "vip-minibus",
    "oneWay": 286.5,
    "roundTrip": 573.0
  },
  {
    "destination": "Oren",
    "vehicleId": "vip-minibus",
    "oneWay": 286.5,
    "roundTrip": 573.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "vip-minibus",
    "oneWay": 352.5,
    "roundTrip": 705.0
  },
  {
    "destination": "Didim",
    "vehicleId": "vip-minibus",
    "oneWay": 318.0,
    "roundTrip": 636.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "vip-minibus-long",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "vip-minibus-long",
    "oneWay": 181.5,
    "roundTrip": 363.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "vip-minibus-long",
    "oneWay": 155.0,
    "roundTrip": 310.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "vip-minibus-long",
    "oneWay": 452.5,
    "roundTrip": 905.0
  },
  {
    "destination": "Lara",
    "vehicleId": "vip-minibus-long",
    "oneWay": 486.5,
    "roundTrip": 973.0
  },
  {
    "destination": "Belek",
    "vehicleId": "vip-minibus-long",
    "oneWay": 528.5,
    "roundTrip": 1057.0
  },
  {
    "destination": "Side",
    "vehicleId": "vip-minibus-long",
    "oneWay": 584.0,
    "roundTrip": 1168.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "vip-minibus-long",
    "oneWay": 544.5,
    "roundTrip": 1089.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "vip-minibus-long",
    "oneWay": 518.0,
    "roundTrip": 1036.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "vip-minibus-long",
    "oneWay": 602.5,
    "roundTrip": 1205.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "vip-minibus-long",
    "oneWay": 444.5,
    "roundTrip": 889.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "vip-minibus-long",
    "oneWay": 726.0,
    "roundTrip": 1452.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 655.0,
    "roundTrip": 1310.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "vip-minibus-long",
    "oneWay": 502.5,
    "roundTrip": 1005.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 739.0,
    "roundTrip": 1478.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 457.5,
    "roundTrip": 915.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "vip-minibus-long",
    "oneWay": 405.0,
    "roundTrip": 810.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "vip-minibus-long",
    "oneWay": 339.0,
    "roundTrip": 678.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "vip-minibus-long",
    "oneWay": 394.5,
    "roundTrip": 789.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "vip-minibus-long",
    "oneWay": 415.5,
    "roundTrip": 831.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "vip-minibus-long",
    "oneWay": 363.0,
    "roundTrip": 726.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 381.5,
    "roundTrip": 763.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "vip-minibus-long",
    "oneWay": 397.0,
    "roundTrip": 794.0
  },
  {
    "destination": "Torba",
    "vehicleId": "vip-minibus-long",
    "oneWay": 384.0,
    "roundTrip": 768.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "vip-minibus-long",
    "oneWay": 413.0,
    "roundTrip": 826.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "vip-minibus-long",
    "oneWay": 407.5,
    "roundTrip": 815.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "vip-minibus-long",
    "oneWay": 426.0,
    "roundTrip": 852.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "vip-minibus-long",
    "oneWay": 392.0,
    "roundTrip": 784.0
  },
  {
    "destination": "Oren",
    "vehicleId": "vip-minibus-long",
    "oneWay": 392.0,
    "roundTrip": 784.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "vip-minibus-long",
    "oneWay": 481.5,
    "roundTrip": 963.0
  },
  {
    "destination": "Didim",
    "vehicleId": "vip-minibus-long",
    "oneWay": 436.5,
    "roundTrip": 873.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "minibus-long",
    "oneWay": 139.0,
    "roundTrip": 278.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "minibus-long",
    "oneWay": 139.0,
    "roundTrip": 278.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "minibus-long",
    "oneWay": 102.5,
    "roundTrip": 205.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "minibus-long",
    "oneWay": 331.5,
    "roundTrip": 663.0
  },
  {
    "destination": "Lara",
    "vehicleId": "minibus-long",
    "oneWay": 355.0,
    "roundTrip": 710.0
  },
  {
    "destination": "Belek",
    "vehicleId": "minibus-long",
    "oneWay": 386.5,
    "roundTrip": 773.0
  },
  {
    "destination": "Side",
    "vehicleId": "minibus-long",
    "oneWay": 428.5,
    "roundTrip": 857.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "minibus-long",
    "oneWay": 400.0,
    "roundTrip": 800.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "minibus-long",
    "oneWay": 378.5,
    "roundTrip": 757.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "minibus-long",
    "oneWay": 442.0,
    "roundTrip": 884.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "minibus-long",
    "oneWay": 326.0,
    "roundTrip": 652.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "minibus-long",
    "oneWay": 531.5,
    "roundTrip": 1063.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "minibus-long",
    "oneWay": 478.5,
    "roundTrip": 957.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "minibus-long",
    "oneWay": 368.0,
    "roundTrip": 736.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "minibus-long",
    "oneWay": 539.0,
    "roundTrip": 1078.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "minibus-long",
    "oneWay": 334.0,
    "roundTrip": 668.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "minibus-long",
    "oneWay": 294.5,
    "roundTrip": 589.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "minibus-long",
    "oneWay": 247.0,
    "roundTrip": 494.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "minibus-long",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "minibus-long",
    "oneWay": 305.0,
    "roundTrip": 610.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "minibus-long",
    "oneWay": 265.5,
    "roundTrip": 531.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "minibus-long",
    "oneWay": 278.5,
    "roundTrip": 557.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "minibus-long",
    "oneWay": 289.0,
    "roundTrip": 578.0
  },
  {
    "destination": "Torba",
    "vehicleId": "minibus-long",
    "oneWay": 281.5,
    "roundTrip": 563.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "minibus-long",
    "oneWay": 302.5,
    "roundTrip": 605.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "minibus-long",
    "oneWay": 297.0,
    "roundTrip": 594.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "minibus-long",
    "oneWay": 310.5,
    "roundTrip": 621.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "minibus-long",
    "oneWay": 286.5,
    "roundTrip": 573.0
  },
  {
    "destination": "Oren",
    "vehicleId": "minibus-long",
    "oneWay": 286.5,
    "roundTrip": 573.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "minibus-long",
    "oneWay": 352.5,
    "roundTrip": 705.0
  },
  {
    "destination": "Didim",
    "vehicleId": "minibus-long",
    "oneWay": 318.0,
    "roundTrip": 636.0
  }
]

export function findTransferPrice(destination: string, vehicleId: string, tripType: 'one-way' | 'round-trip') {
  const price = transferPrices.find((item) => item.destination === destination && item.vehicleId === vehicleId)
  return price ? (tripType === 'one-way' ? price.oneWay : price.oneWay * 2) : null
}
