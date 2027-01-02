// Fixed growth angles keep the crystal needles stable between renders and across translations.
function iceFern(x: number, y: number, length: number, angle: number, bend: number, depth: number): string {
  const paths: string[] = []
  const point = (fraction: number) => {
    const direction = angle + bend * fraction
    return [x + length * fraction * Math.cos(direction), y + length * fraction * Math.sin(direction)]
  }
  const position = (coordinates: number[]) => coordinates.map(value => value.toFixed(1)).join(' ')
  paths.push(`M${position([x, y])}Q${position(point(.47))} ${position(point(1))}`)
  if (depth > 0) {
    for (let pair = 1; pair <= 5; pair++) {
      const along = pair / 6.5
      for (const side of [-1, 1]) {
        const offset = along + (side === 1 ? .032 : 0)
        const [stemX, stemY] = point(offset)
        paths.push(iceFern(stemX, stemY, length * (1 - offset) * .46,
          angle + bend * offset + side * (.61 + along * .13), side * .09, depth - 1))
      }
    }
  }
  return paths.join('')
}

export const frostFronds = iceFern(0, 0, 115, -Math.PI / 2, -.09, 2)
