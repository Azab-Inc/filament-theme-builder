const CONSTANTS: readonly number[] = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]

export function sha256Hex(value: string): string {
  const bytes: number[] = Array.from(new TextEncoder().encode(value))
  const bitLength: number = bytes.length * 8
  bytes.push(0x80)
  while ((bytes.length + 8) % 64 !== 0) bytes.push(0)
  for (let shift: number = 7; shift >= 0; shift -= 1) bytes.push(Math.floor(bitLength / 2 ** (shift * 8)) & 0xff)
  const hash: number[] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  for (let offset: number = 0; offset < bytes.length; offset += 64) {
    const schedule: number[] = Array.from({ length: 64 }, (_unused: unknown, index: number): number => index < 16 ? ((bytes[offset + index * 4]! << 24) | (bytes[offset + index * 4 + 1]! << 16) | (bytes[offset + index * 4 + 2]! << 8) | bytes[offset + index * 4 + 3]!) >>> 0 : 0)
    for (let index: number = 16; index < 64; index += 1) {
      const right7: number = (schedule[index - 15]! >>> 7) | (schedule[index - 15]! << 25)
      const right18: number = (schedule[index - 15]! >>> 18) | (schedule[index - 15]! << 14)
      const right3: number = schedule[index - 15]! >>> 3
      const s0: number = (right7 ^ right18 ^ right3) >>> 0
      const right17: number = (schedule[index - 2]! >>> 17) | (schedule[index - 2]! << 15)
      const right19: number = (schedule[index - 2]! >>> 19) | (schedule[index - 2]! << 13)
      const right10: number = schedule[index - 2]! >>> 10
      const s1: number = (right17 ^ right19 ^ right10) >>> 0
      schedule[index] = (schedule[index - 16]! + s0 + schedule[index - 7]! + s1) >>> 0
    }
    let a: number = hash[0]!
    let b: number = hash[1]!
    let c: number = hash[2]!
    let d: number = hash[3]!
    let e: number = hash[4]!
    let f: number = hash[5]!
    let g: number = hash[6]!
    let h: number = hash[7]!
    for (let index: number = 0; index < 64; index += 1) {
      const s1: number = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0
      const choose: number = ((e & f) ^ (~e & g)) >>> 0
      const temp1: number = (h + s1 + choose + CONSTANTS[index]! + schedule[index]!) >>> 0
      const s0: number = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0
      const majority: number = ((a & b) ^ (a & c) ^ (b & c)) >>> 0
      const temp2: number = (s0 + majority) >>> 0
      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0
    }
    hash[0] = (hash[0]! + a) >>> 0; hash[1] = (hash[1]! + b) >>> 0; hash[2] = (hash[2]! + c) >>> 0; hash[3] = (hash[3]! + d) >>> 0
    hash[4] = (hash[4]! + e) >>> 0; hash[5] = (hash[5]! + f) >>> 0; hash[6] = (hash[6]! + g) >>> 0; hash[7] = (hash[7]! + h) >>> 0
  }
  return hash.map((part: number): string => part.toString(16).padStart(8, '0')).join('')
}
