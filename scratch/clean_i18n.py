import os
import json

def remove_kilo_keys(file_path):
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        changed = False
        
        # Remove top level keys in cliTools
        if 'cliTools' in data:
            if 'kiloManualConfiguration' in data['cliTools']:
                del data['cliTools']['kiloManualConfiguration']
                changed = True
            
            if 'toolUseCases' in data['cliTools']:
                if 'kilo' in data['cliTools']['toolUseCases']:
                    del data['cliTools']['toolUseCases']['kilo']
                    changed = True
            
            if 'toolDescriptions' in data['cliTools']:
                if 'kilo' in data['cliTools']['toolDescriptions']:
                    del data['cliTools']['toolDescriptions']['kilo']
                    changed = True
                    
        if changed:
            with open(file_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, indent=2, ensure_ascii=False)
            print(f"Updated {file_path}")
        else:
            print(f"No changes for {file_path}")
            
    except Exception as e:
        print(f"Error processing {file_path}: {e}")

i18n_dir = r"c:\Users\marvi\Desktop\.Agents-skills\OmniRoute\src\i18n\messages"
for filename in os.listdir(i18n_dir):
    if filename.endswith(".json"):
        remove_kilo_keys(os.path.join(i18n_dir, filename))
