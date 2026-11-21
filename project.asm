.MODEL SMALL
.STACK 100H

.DATA

	DEVICES DB 00000000B

	TITLE_MSG DB 13, 10, '8-BIT SMART ROOM CONTROL SYSTEM $'

	MENU_MSG  DB 13, 10, '1. Toggle Lights       (Bit 0)'
              DB 13, 10, '2. Toggle Fan          (Bit 1)'
              DB 13, 10, '3. Toggle AC           (Bit 2)'
              DB 13, 10, '4. Toggle Door Lock    (Bit 3)'
              DB 13, 10, '5. Toggle Alarm        (Bit 4)'
              DB 13, 10, '6. Toggle Camera       (Bit 5)'
              DB 13, 10, '7. Toggle Wi-Fi        (Bit 6)'
              DB 13, 10, '8. Toggle Backup Power (Bit 7)'
              DB 13, 10, '9. Security Mode   0. All OFF   Q. Quit'
              DB 13, 10, 'Enter choice: $'
	
.CODE

MAIN PROC
	MOV AX, @DATA
	MOV DS, AX

MENU_LOOP:
	;TO DISPLAY MAIN TITLE MESSAGE
	LEA DX, TITLE_MSG
	MOV AH, 09H
	INT 21H

	;TO DISPLAY MENU OPTIONS
	LEA DX, MENU_MSG
	MOV AH, 09H
	INT 21H

	;GET USER CHOICE AS INPUT
	MOV AH, 01H
	INT 21H
	
	;CHECK USER INPUT AND TAKE DECISION ACCORDING TO IT
	;FOR EXIT
	CMP AL, 'Q'   
	JE EXIT_PROG
	CMP AL, 'q'
	JE EXIT_PROG

	;FOR LIGHT (0-BIT)
	CMP AL, '0'
	JE TOGGLE_0

	;FOR FAN (1-BIT)
	CMP AL, '1'
	JE TOGGLE_1

	;FOR AC (2-BIT)
	CMP AL, '2'
	JE TOGGLE_2

	;FOR DOOR LOCK (3-BIT)
	CMP AL, '3'
	JE TOGGLE_3
	
	;FOR ALARM (4-BIT)
	CMP AL, '4'
	JE TOGGLE_4
	
	;FOR CAMERA (5-BIT)
	CMP AL, '5'
	JE TOGGLE_5
	
	;FOR WIFI (6-BIT)
	CMP AL, '6'
	JE TOGGLE_6
	
	;FOR BACKUP POWER (7-BIT)
	CMP AL, '7'
	JE TOGGLE_7

	;FOR SECUTIRY MODE
	CMP AL, '8'
	JE SEC_MODE
	
	;FOR ALL-OFF
	CMP AL, '9'
	JE ALL_OFF

	;FOR INVALID KEY
	JMP MENU_LOOP

TOGGLE_0:
	NOP 
	EXIT_PROG
	
TOGGLE_1:
	NOP 
	EXIT_PROG
	
TOGGLE_2:
	NOP 
	EXIT_PROG
	
TOGGLE_3:
	NOP 
	EXIT_PROG
	
TOGGLE_4:
	NOP 
	EXIT_PROG
	
TOGGLE_5:
	NOP 
	EXIT_PROG
	
TOGGLE_6:
	NOP 
	EXIT_PROG
	
TOGGLE_7:
	NOP 
	EXIT_PROG
	
SEC_MODE:
	NOP 
	EXIT_PROG
	
ALL_OFF:
	NOP 
	EXIT_PROG
	
EXIT_PROG:
	MOV AH, 4CH
	INT 21H
MAIN ENDP
END MAIN