// Names from the official Traditional Chinese FFXIV party manual. Limited jobs excluded.
export const JOB_NAMES=Object.freeze({PLD:'騎士',WAR:'戰士',DRK:'暗黑騎士',GNB:'絕槍戰士',WHM:'白魔道士',SCH:'學者',AST:'占星術師',SGE:'賢者',MNK:'武僧',DRG:'龍騎士',NIN:'忍者',SAM:'武士',RPR:'奪魂者',VPR:'毒蛇劍士',BRD:'吟遊詩人',MCH:'機工士',DNC:'舞者',BLM:'黑魔道士',SMN:'召喚士',RDM:'赤魔道士',PCT:'繪靈法師'});
export const jobName=code=>Object.hasOwn(JOB_NAMES,code)?JOB_NAMES[code]:String(code??'');
