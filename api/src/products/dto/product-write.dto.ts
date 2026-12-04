import { Transform } from 'class-transformer';
import {
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

const UPC_PATTERN = /^\d{12}$/;
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export class ProductWriteDto {
  @IsOptional()
  @IsString({ message: 'token debe ser texto' })
  token?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'upcCode es obligatorio' })
  @IsString({ message: 'upcCode debe ser texto' })
  @Matches(UPC_PATTERN, {
    message: 'upcCode debe tener exactamente 12 dígitos',
  })
  upcCode!: string;

  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }

    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsOptional()
  @IsString({ message: 'upcDescription debe ser texto' })
  upcDescription?: string | null;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsNotEmpty({ message: 'categoryCode es obligatorio' })
  @IsString({ message: 'categoryCode debe ser texto' })
  categoryCode!: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio' })
  @IsString({ message: 'subCategoryCode debe ser texto' })
  subCategoryCode!: string;

  @IsOptional()
  @Matches(ISO_UTC_PATTERN, {
    message: '$property debe tener el formato YYYY-MM-DDTHH:mm:ssZ',
  })
  @IsISO8601(
    { strict: true, strictSeparator: true },
    {
      message:
        '$property debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ',
    },
  )
  dateAdded?: string | null;

  @IsOptional()
  @Matches(ISO_UTC_PATTERN, {
    message: '$property debe tener el formato YYYY-MM-DDTHH:mm:ssZ',
  })
  @IsISO8601(
    { strict: true, strictSeparator: true },
    {
      message:
        '$property debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ',
    },
  )
  updatedDate?: string | null;

  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }

    return value.trim() === '' ? null : value;
  })
  @IsOptional()
  @IsString({ message: 'addedBy debe ser texto' })
  addedBy?: string | null;

  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }

    return value.trim() === '' ? null : value;
  })
  @IsOptional()
  @IsString({ message: 'modifiedBy debe ser texto' })
  modifiedBy?: string | null;
}
