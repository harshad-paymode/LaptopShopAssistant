#The function checks if all the parameters are collected by the function call or not
def intent_confirmation_layer(requirements_dict):
  #Converting budget string to integer
  try:
    requirements_dict['Budget'] = int(requirements_dict['Budget'])
  except Exception:
    pass
  
  missing_parameters = []
  if requirements_dict['GPU_intensity'] not in ['low','medium','high']:
    missing_parameters.append('GPU_intensity')

  if requirements_dict['display_quality'] not in ['low','medium','high']:
    missing_parameters.append('display_quality')

  if requirements_dict['Portability'] not in ['low','medium','high']:
    missing_parameters.append('Portability')

  if requirements_dict['Multitasking'] not in ['low','medium','high']:
    missing_parameters.append('Multitasking')

  if requirements_dict['Processing_speed'] not in ['low','medium','high']:
    missing_parameters.append('Processing_speed')

  if not isinstance(requirements_dict['Budget'],int) and int(requirements_dict['Budget']) <=0:
    missing_parameters.append('Budget')

  return missing_parameters

