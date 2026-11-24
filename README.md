# BitRoom-8086: 8-Bit Smart Room & Security Controller

![Assembly](https://img.shields.io/badge/Language-8086%20Assembly-blue.svg)
![Assembler](https://img.shields.io/badge/Toolchain-TASM%20%2F%20TLINK-orange.svg)
![Environment](https://img.shields.io/badge/Emulator-DOSBox-green.svg)
![Architecture](https://img.shields.io/badge/Register%20Model-1--Byte%20Bit--Packed-purple.svg)

**BitRoom-8086** is a low-level embedded control register simulation written in 16-bit Intel 8086 Assembly Language. Inspired by memory-mapped microcontroller registers (such as ATmega328P `PORTD`), the system packs the `ON`/`OFF` states of **8 smart room appliances** into **one single byte (`8 bits`)** and manipulates them in real time using bitwise logic (`XOR`, `MOV`, `AND`, `SHL`).

---

## Key Features

- **1-Byte Memory-Mapped Architecture:** Controls 8 independent devices inside a single 8-bit variable (`DEVICES DB 00000000B`), avoiding multi-variable memory overhead.
- **Direct Bit-Aligned Controls (`0`–`7`):** Each numeric key maps directly to its corresponding bit index (`0` = Bit 0 through `7` = Bit 7) using single-bit `XOR` masks.
- **One-Instruction Security Mode (`8`):** Activates perimeter security (`Door Lock`, `Alarm`, and `Camera` ON; all non-essential appliances OFF) in a single atomic write (`MOV DEVICES, 00111000B`).
- **Master System Reset (`9`):** Clears all 8 bits simultaneously (`00000000B`) to shut down the room.
- **Real-Time Binary Telemetry:** Uses bit-shifting (`SHL BL, 1`) and Carry Flag inspection (`JC`) inside a counted loop (`CX = 8`) to render the live 8-bit register state on screen after every operation.
- **Optional Visual Companion Bridge:** Supports one-way state telemetry (`STATE.TXT`) to drive a live React smart-room floorplan alongside DOSBox.

---

## 8-Bit Register Layout

Every bit inside the `DEVICES` byte corresponds to a specific room appliance (`1` = **ON**, `0` = **OFF**):

```text
Bit Index:     7      6      5      4      3      2      1      0
            +------+------+------+------+------+------+------+------+
DEVICES:    |  0   |  0   |  0   |  0   |  0   |  0   |  0   |  0   |
            +------+------+------+------+------+------+------+------+
               |      |      |      |      |      |      |      |
               |      |      |      |      |      |      |      +-- [Key 0] Lights
               |      |      |      |      |      |      +--------- [Key 1] Fan
               |      |      |      |      |      +---------------- [Key 2] Air Conditioner
               |      |      |      |      +----------------------- [Key 3] Door Lock
               |      |      |      +------------------------------ [Key 4] Intruder Alarm
               |      |      +------------------------------------- [Key 5] Security Camera
               |      +-------------------------------------------- [Key 6] Wi-Fi Router
               +--------------------------------------------------- [Key 7] Backup Power
