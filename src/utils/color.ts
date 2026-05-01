export function getColorFromZ(z: number) {
    // simple gradient: low = blue, high = red
    const t = (z + 5) / 10;
    return [t, 0, 1 - t];
}