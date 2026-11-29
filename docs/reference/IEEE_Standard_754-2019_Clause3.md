# IEEE Std 754-2019 — IEEE Standard for Floating-Point Arithmetic

> Pages 16–25 (Clause 3: Floating-point formats)

---

## 3. Floating-point formats

### 3.1 Overview

#### 3.1.1 Formats

This clause defines floating-point formats, which are used to represent a finite subset of real numbers (see 3.2). Formats are characterized by their radix, precision, and exponent range, and each format can represent a unique set of floating-point data (see 3.3).

All formats can be supported as **arithmetic formats**; that is, they may be used to represent floating-point operands or results for the operations described in later clauses of this standard.

Specific fixed-width encodings for binary and decimal formats are defined in this clause for a subset of the formats (see 3.4 and 3.5). These **interchange formats** are identified by their size (see 3.6) and can be used for the exchange of floating-point data between implementations.

Five **basic formats** are defined in this clause:

- Three binary formats, with encodings in lengths of 32, 64, and 128 bits.
- Two decimal formats, with encodings in lengths of 64 and 128 bits.

Additional arithmetic formats are recommended for extending these basic formats (see 3.7).

The choice of which of this standard's formats to support is language-defined or, if the relevant language standard is silent or defers to the implementation, implementation-defined. The names used for formats in this standard are not necessarily those used in programming environments.

#### 3.1.2 Conformance

A conforming implementation of any supported format shall provide means to initialize that format and shall provide conversions between that format and all other supported formats.

A conforming implementation of a supported arithmetic format shall provide all the operations of this standard defined in Clause 5, for that format.

A conforming implementation of a supported interchange format shall provide means to read and write that format using a specific encoding defined in this clause, for that format.

A programming environment conforms to this standard, in a particular radix, by implementing one or more of the basic formats of that radix as both a supported arithmetic format and a supported interchange format.

---

### 3.2 Specification levels

Floating-point arithmetic is a systematic approximation of real arithmetic, as illustrated in Table 3.1. Floating-point arithmetic can only represent a finite subset of the continuum of real numbers. Consequently certain properties of real arithmetic, such as associativity of addition, do not always hold for floating-point arithmetic.

**Table 3.1—Relationships between different specification levels for a particular format**

| Level / Mapping | Representation / Domain | Description |
| :--- | :---: | :--- |
| Level 1 | $\{-\infty \dots 0 \dots +\infty\}$ | Extended real numbers. |
| many-to-one $\downarrow$ | *rounding* | $\uparrow$ projection (except for NaN) |
| Level 2 | $\{-\infty \dots -0\} \cup \{+0 \dots +\infty\} \cup \mathbf{NaN}$ | Floating-point data—an algebraically closed system. |
| one-to-many $\downarrow$ | *representation specification* | $\uparrow$ many-to-one |
| Level 3 | $(\textit{sign}, \textit{exponent}, \textit{significand}) \cup \{-\infty, +\infty\} \cup \mathbf{qNaN} \cup \mathbf{sNaN}$ | Representations of floating-point data. |
| one-to-many $\downarrow$ | *encoding for representations of floating-point data* | $\uparrow$ many-to-one |
| Level 4 | **0111000...** | Bit strings. |

The mathematical structure underpinning the arithmetic in this standard is the extended reals, that is, the set of real numbers together with positive and negative infinity. For a given format, the process of *rounding* (see Clause 4) maps an extended real number to a *floating-point number included* in that format. A *floating-point datum*, which can be a signed zero, finite non-zero number, signed infinity, or a NaN (not-a-number), can be mapped to one or more *representations of floating-point data* in a format.

The representations of floating-point data in a format consist of:

- triples $(sign, exponent, significand)$; in radix $b$, the floating-point number represented by a triple is $(-1)^{sign} \times b^{exponent} \times significand$
- $+\infty$, $-\infty$
- qNaN (quiet), sNaN (signaling).

An *encoding* maps a representation of a floating-point datum to a bit string. An encoding might map some representations of floating-point data to more than one bit string. A NaN encoding should be used to store retrospective diagnostic information (see 6.2).

---

### 3.3 Sets of floating-point data

This subclause specifies the sets of floating-point data representable within all floating-point formats; the encodings for specific representations of floating-point data in interchange formats are defined in 3.4 and 3.5, and the parameters for interchange formats are defined in 3.6.

The set of finite floating-point numbers representable within a particular format is determined by the following integer parameters:

- $b =$ the radix, 2 or 10
- $p =$ the number of digits in the significand (precision)
- $emax =$ the maximum exponent $e$
- $emin =$ the minimum exponent $e$

$emin$ shall be $1 - emax$ for all formats.

The values of these parameters for each basic format are given in Table 3.2, in which each format is identified by its radix and the number of bits in its encoding. Constraints on these parameters for extended and extendable precision formats are given in 3.7.

Within each format, the following floating-point data shall be represented:

- Signed zero and non-zero floating-point numbers of the form $(-1)^s \times b^e \times m$, where
  - $s$ is 0 or 1.
  - $e$ is any integer $emin \le e \le emax$.
  - $m$ is a number represented by a digit string of the form $d_0 \bullet d_1 d_2 \dots d_{p-1}$ where $d_i$ is an integer digit $0 \le d_i < b$ (therefore $0 \le m < b$).
- Two infinities, $+\infty$ and $-\infty$.
- Two NaNs, qNaN (quiet) and sNaN (signaling).

These are the only floating-point data represented.

In the foregoing description, the significand $m$ is viewed in a scientific form, with the radix point immediately following the first digit. It is also convenient for some purposes to view the significand as an integer; in which case the finite floating-point numbers are described thus:

- Signed zero and non-zero floating-point numbers of the form $(-1)^s \times b^q \times c$, where
  - $s$ is 0 or 1.
  - $q$ is any integer $emin \le q + p - 1 \le emax$.
  - $c$ is a number represented by a digit string of the form $d_0 d_1 d_2 \dots d_{p-1}$ where $d_i$ is an integer digit $0 \le d_i < b$ ($c$ is therefore an integer with $0 \le c < b^p$).

This view of the significand as an integer $c$, with its corresponding exponent $q$, describes exactly the same set of zero and non-zero floating-point numbers as the view in scientific form. (For finite floating-point numbers, $e = q + p - 1$ and $m = c \times b^{1-p}$.)

The smallest positive *normal* floating-point number is $b^{emin}$ and the largest is $b^{emax} \times (b - b^{1-p})$. The non-zero floating-point numbers for a format with magnitude less than $b^{emin}$ are called *subnormal* because their magnitudes lie between zero and the smallest normal magnitude. They always have fewer than $p$ significant digits. Every finite floating-point number is an integral multiple of the smallest subnormal magnitude $b^{emin} \times b^{1-p}$.

For a floating-point number that has the value zero, the sign $s$ provides extra information. Although all formats have distinct representations for $+0$ and $-0$, the sign of a zero is significant in some circumstances, such as division by zero, but not in others (see 6.3). Binary interchange formats have just one representation each for $+0$ and $-0$, but decimal formats have many. In this standard, $0$ and $\infty$ are written without a sign when the sign is not important.

**Table 3.2—Parameters defining basic format floating-point numbers**

| parameter | binary32 ($b=2$) | binary64 ($b=2$) | binary128 ($b=2$) | decimal64 ($b=10$) | decimal128 ($b=10$) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| $p$, digits | 24 | 53 | 113 | 16 | 34 |
| $emax$ | +127 | +1023 | +16383 | +384 | +6144 |

---

### 3.4 Binary interchange format encodings

Each floating-point number has just one encoding in a binary interchange format. To make the encoding unique, in terms of the parameters in 3.3, the value of the significand $m$ is maximized by decreasing $e$ until either $e = emin$ or $m \ge 1$. After this process is done, if $e = emin$ and $0 < m < 1$, the floating-point number is subnormal. Subnormal numbers (and zero) are encoded with a reserved biased exponent value.

Representations of floating-point data in the binary interchange formats are uniquely encoded in $k$ bits in the following three fields ordered as shown in Figure 3.1:

a) 1-bit sign $S$
b) $w$-bit biased exponent $E = e + bias$
c) $(t = p - 1)$-bit trailing significand field digit string $T = d_1 d_2 \dots d_{p-1}$; the leading bit of the significand, $d_0$, is implicitly encoded in the biased exponent $E$.

```text
 1 bit  MSB      w bits      LSB MSB            t = p - 1 bits            LSB
+------+------------------------+--------------------------------------------+
|  S   |           E            |                     T                      |
|(sign)|   (biased exponent)    |        (trailing significand field)        |
+------+------------------------+--------------------------------------------+
        E_0 .............. E_{w-1} d_1 ............................... d_{p-1}
```

**Figure 3.1—Binary interchange floating-point format**

The values of $k$, $p$, $t$, $w$, and $bias$ for binary interchange formats are listed in Table 3.5 (see 3.6).

The range of the encoding's biased exponent $E$ shall include:

- every integer between $1$ and $2^w - 2$, inclusive, to encode normal numbers
- the reserved value $0$ to encode $\pm 0$ and subnormal numbers
- the reserved value $2^w - 1$ to encode $\pm \infty$ and NaNs.

The representation $r$ of the floating-point datum, and value $v$ of the floating-point datum represented, are inferred from the constituent fields as follows:

a) If $E = 2^w - 1$ and $T \ne 0$, then $r$ is qNaN or sNaN and $v$ is NaN regardless of $S$ and then $d_1$ shall exclusively distinguish between qNaN and sNaN (see 6.2.1).
b) If $E = 2^w - 1$ and $T = 0$, then $r$ and $v = (-1)^S \times (+\infty)$.
c) If $1 \le E \le 2^w - 2$, then $r$ is $(S, (E - bias), (1 + 2^{1-p} \times T))$;
   the value of the corresponding floating-point number is $v = (-1)^S \times 2^{E - bias} \times (1 + 2^{1-p} \times T)$;
   thus normal numbers have an implicit leading significand bit of 1.
d) If $E = 0$ and $T \ne 0$, then $r$ is $(S, emin, (0 + 2^{1-p} \times T))$;
   the value of the corresponding floating-point number is $v = (-1)^S \times 2^{emin} \times (0 + 2^{1-p} \times T)$;
   thus subnormal numbers have an implicit leading significand bit of 0.
e) If $E = 0$ and $T = 0$, then $r$ is $(S, emin, 0)$ and $v = (-1)^S \times (+0)$ (signed zero, see 6.3).

In binary interchange formats, all number and NaN encodings are canonical.

> **NOTE**—Where $k$ is either 64 or a multiple of 32 and $\ge 128$, for these encodings all of the following are true (where $\text{round}()$ rounds to the nearest integer):
>
> $$
> \begin{aligned}
> k &= 1 + w + t = w + p = 32 \times \text{ceiling}\big((p + \text{round}(4 \times \log_2(p + \text{round}(4 \times \log_2(p)) - 13)) - 13) / 32\big) \\
> w &= k - t - 1 = k - p = \text{round}(4 \times \log_2(k)) - 13 \\
> t &= k - w - 1 = p - 1 = k - \text{round}(4 \times \log_2(k)) + 12 \\
> p &= k - w = t + 1 = k - \text{round}(4 \times \log_2(k)) + 13 \\
> emax &= bias = 2^{(w-1)} - 1 \\
> emin &= 1 - emax = 2 - 2^{(w-1)}.
> \end{aligned}
> $$

---

### 3.5 Decimal interchange format encodings

#### 3.5.1 Cohorts

Unlike in a binary floating-point format, in a decimal floating-point format a number might have multiple representations. The set of representations a floating-point number maps to is called the floating-point number's *cohort*; the members of a cohort are distinct *representations* of the same floating-point number. For example, if $c$ is a multiple of 10 and $q$ is less than its maximum allowed value, then $(s, q, c)$ and $(s, q + 1, c / 10)$ are two representations for the same floating-point number and are members of the same cohort.

While numerically equal, different members of a cohort can be distinguished by the decimal-specific operations (see 5.3.2, 5.5.2, and 5.7.3). The cohorts of different floating-point numbers might have different numbers of members. If a finite non-zero number's representation has $n$ decimal digits from its most significant non-zero digit to its least significant non-zero digit, the representation's cohort will have at most $p - n + 1$ members where $p$ is the number of digits of precision in the format.

For example, a one-digit floating-point number might have up to $p$ different representations while a $p$-digit floating-point number with no trailing zeros has only one representation. (An $n$-digit floating-point number might have fewer than $p - n + 1$ members in its cohort if it is near the extremes of the format's exponent range.) A zero has a much larger cohort: the cohort of $+0$ contains a representation for each exponent, as does the cohort of $-0$.

For decimal arithmetic, besides specifying a numerical result, the arithmetic operations also select a member of the result's cohort according to 5.2. Decimal applications can make use of the additional information cohorts convey.

#### 3.5.2 Encodings

Representations of floating-point data in the decimal interchange formats are encoded in $k$ bits in the following three fields, whose detailed layouts and canonical (preferred) encodings are described below.

a) 1-bit sign $S$.
b) A $w + 5$ bit combination field $G$ encoding classification and, if the encoded datum is a finite number, the exponent $q$ and four significand bits (1 or 3 of which are implied). The biased exponent $E$ is a $w + 2$ bit quantity $q + bias$, where the value of the first two bits of the biased exponent taken together is either 0, 1, or 2.
c) A $t$-bit trailing significand field $T$ that contains $J \times 10$ bits and contains the bulk of the significand. When this field is combined with the leading significand bits from the combination field, the format encodes a total of $p = 3 \times J + 1$ decimal digits.

```text
 1 bit  MSB     w + 5 bits     LSB MSB            t = J × 10 bits           LSB
+------+--------------------------+--------------------------------------------+
|  S   |            G             |                     T                      |
|(sign)|   (combination field)    |        (trailing significand field)        |
+------+--------------------------+--------------------------------------------+
        G_0 .............. G_{w+4}  decimal encoding: J declets give 3×J = p - 1 digits
                                    binary encoding: t bits give values from 0 through 2^t - 1
```

**Figure 3.2—Decimal interchange floating-point formats**

The values of $k$, $p$, $t$, $w$, and $bias$ for decimal interchange formats are listed in Table 3.6 (see 3.6).

The representation $r$ of the floating-point datum, and value $v$ of the floating-point datum represented, are inferred from the constituent fields as follows:

a) If $G_0$ through $G_4$ are `11111`, then $v$ is NaN regardless of $S$. Furthermore, if $G_5$ is `1`, then $r$ is sNaN; otherwise $r$ is qNaN. The remaining bits of $G$ are ignored, and $T$ is the payload, which can be used to distinguish various NaNs.

   The payload is encoded similarly to finite numbers described below, with $G$ treated as though all bits were zero. The payload corresponds to the significand of finite numbers, interpreted as an integer with a maximum value of $10^{(3 \times J)} - 1$, and the exponent field is ignored (it is treated as if it were zero). A NaN is in its preferred (canonical) encoding if the bits $G_6$ through $G_{w+4}$ are zero and the encoding of the payload is canonical.

b) If $G_0$ through $G_4$ are `11110` then $r$ and $v = (-1)^S \times (+\infty)$. The values of the remaining bits in $G$, and $T$, are ignored. The two canonical encodings of infinity have bits $G_5$ through $G_{w+4} = 0$, and $T = 0$.

c) For finite numbers, $r$ is $(S, E - bias, C)$ and $v = (-1)^S \times 10^{(E - bias)} \times C$, where $C$ is the concatenation of the leading significand digit or bits from the combination field $G$ and the trailing significand field $T$, and where the biased exponent $E$ is encoded in the combination field. The encoding within these fields depends on whether the implementation uses the decimal or the binary encoding for the significand.

   1) If the implementation uses the *decimal* encoding for the significand, then the least significant $w$ bits of the exponent are $G_5$ through $G_{w+4}$. The most significant two bits of the biased exponent and the decimal digit string $d_0 d_1 \dots d_{p-1}$ of the significand are formed from bits $G_0$ through $G_4$ and $T$ as follows:

      i) When the most significant five bits of $G$ are `110xx` or `1110x`, the leading significand digit $d_0$ is $8 + G_4$, a value 8 or 9, and the leading biased exponent bits are $2G_2 + G_3$, a value 0, 1, or 2.
      ii) When the most significant five bits of $G$ are `0xxxx` or `10xxx`, the leading significand digit $d_0$ is $4G_2 + 2G_3 + G_4$, a value in the range 0 through 7, and the leading biased exponent bits are $2G_0 + G_1$, a value 0, 1, or 2. Consequently if $T$ is 0 and the most significant five bits of $G$ are `00000`, `01000`, or `10000`, then $v = (-1)^S \times (+0)$.

      The $p - 1 = 3 \times J$ decimal digits $d_1 \dots d_{p-1}$ are encoded by $T$, which contains $J$ declets encoded in densely packed decimal.

      A canonical significand has only canonical declets, as shown in Tables 3.3 and 3.4. Computational operations accept all 1024 possible declets in operands. Except for quiet-computational operations (see 5.5), computational operations produce only the 1000 canonical declets.

   2) Alternatively, if the implementation uses the *binary* encoding for the significand, then:

      i) If $G_0$ and $G_1$ together are one of `00`, `01`, or `10`, then the biased exponent $E$ is formed from $G_0$ through $G_{w+1}$ and the significand is formed from bits $G_{w+2}$ through the end of the encoding (including $T$).
      ii) If $G_0$ and $G_1$ together are `11` and $G_2$ and $G_3$ together are one of `00`, `01`, or `10`, then the biased exponent $E$ is formed from $G_2$ through $G_{w+3}$ and the significand is formed by prefixing the 4 bits $(8 + G_{w+4})$ to $T$.

      The maximum value of the binary-encoded significand is the same as that of the corresponding decimal-encoded significand; that is, $10^{(3 \times J + 1)} - 1$ (or $10^{(3 \times J)} - 1$ when $T$ is used as the payload of a NaN). If the value exceeds the maximum, the significand $c$ is non-canonical and the value used for $c$ is zero.

      Computational operations generally produce only canonical significands, and always accept non-canonical significands in operands.

> **NOTE**—Where $k$ is a positive multiple of 32, for these encodings all of the following are true:
>
> $$
> \begin{aligned}
> k &= 1 + 5 + w + t = 32 \times \text{ceiling}\big((p + 2) / 9\big) \\
> w &= k - t - 6 = k / 16 + 4 \\
> t &= k - w - 6 = 15 \times k / 16 - 10 \\
> p &= 3 \times t / 10 + 1 = 9 \times k / 32 - 2 \\
> emax &= 3 \times 2^{(w-1)} \\
> emin &= 1 - emax \\
> bias &= emax + p - 2.
> \end{aligned}
> $$

**Decoding densely packed decimal:** Table 3.3 decodes a declet, with 10 bits $\mathbf{b}_{(0)}$ to $\mathbf{b}_{(9)}$, into 3 decimal digits $\mathbf{d}_{(1)}$, $\mathbf{d}_{(2)}$, $\mathbf{d}_{(3)}$. The first column is in binary and an "x" denotes a "don't care" bit. Thus all 1024 possible 10-bit patterns shall be accepted and mapped into 1000 possible 3-digit combinations with some redundancy.

**Table 3.3—Decoding 10-bit densely packed decimal to 3 decimal digits**

| $\mathbf{b}_{(6)}, \mathbf{b}_{(7)}, \mathbf{b}_{(8)}, \mathbf{b}_{(3)}, \mathbf{b}_{(4)}$ | $\mathbf{d}_{(1)}$ | $\mathbf{d}_{(2)}$ | $\mathbf{d}_{(3)}$ |
| :---: | :---: | :---: | :---: |
| `0 x x x x` | $4b_{(0)} + 2b_{(1)} + b_{(2)}$ | $4b_{(3)} + 2b_{(4)} + b_{(5)}$ | $4b_{(7)} + 2b_{(8)} + b_{(9)}$ |
| `1 0 0 x x` | $4b_{(0)} + 2b_{(1)} + b_{(2)}$ | $4b_{(3)} + 2b_{(4)} + b_{(5)}$ | $8 + b_{(9)}$ |
| `1 0 1 x x` | $4b_{(0)} + 2b_{(1)} + b_{(2)}$ | $8 + b_{(5)}$ | $4b_{(3)} + 2b_{(4)} + b_{(9)}$ |
| `1 1 0 x x` | $8 + b_{(2)}$ | $4b_{(3)} + 2b_{(4)} + b_{(5)}$ | $4b_{(0)} + 2b_{(1)} + b_{(9)}$ |
| `1 1 1 0 0` | $8 + b_{(2)}$ | $8 + b_{(5)}$ | $4b_{(0)} + 2b_{(1)} + b_{(9)}$ |
| `1 1 1 0 1` | $8 + b_{(2)}$ | $4b_{(0)} + 2b_{(1)} + b_{(5)}$ | $8 + b_{(9)}$ |
| `1 1 1 1 0` | $4b_{(0)} + 2b_{(1)} + b_{(2)}$ | $8 + b_{(5)}$ | $8 + b_{(9)}$ |
| `1 1 1 1 1` | $8 + b_{(2)}$ | $8 + b_{(5)}$ | $8 + b_{(9)}$ |

**Encoding densely packed decimal:** Table 3.4 encodes 3 decimal digits $\mathbf{d}_{(1)}$, $\mathbf{d}_{(2)}$, and $\mathbf{d}_{(3)}$, each having 4 bits which can be expressed by a second subscript $\mathbf{d}_{(1,0:3)}$, $\mathbf{d}_{(2,0:3)}$, and $\mathbf{d}_{(3,0:3)}$, where bit 0 is the most significant and bit 3 the least significant, into a declet, with 10 bits $\mathbf{b}_{(0)}$ to $\mathbf{b}_{(9)}$. Most computational operations generate only the 1000 canonical 10-bit patterns defined by Table 3.4.

**Table 3.4—Encoding 3 decimal digits to 10-bit densely packed decimal**

| $\mathbf{d}_{(1,0)}, \mathbf{d}_{(2,0)}, \mathbf{d}_{(3,0)}$ | $\mathbf{b}_{(0)}, \mathbf{b}_{(1)}, \mathbf{b}_{(2)}$ | $\mathbf{b}_{(3)}, \mathbf{b}_{(4)}, \mathbf{b}_{(5)}$ | $\mathbf{b}_{(6)}$ | $\mathbf{b}_{(7)}, \mathbf{b}_{(8)}, \mathbf{b}_{(9)}$ |
| :---: | :---: | :---: | :---: | :---: |
| `0 0 0` | $d_{(1,1:3)}$ | $d_{(2,1:3)}$ | `0` | $d_{(3,1:3)}$ |
| `0 0 1` | $d_{(1,1:3)}$ | $d_{(2,1:3)}$ | `1` | $0, 0, d_{(3,3)}$ |
| `0 1 0` | $d_{(1,1:3)}$ | $d_{(3,1:2)}, d_{(2,3)}$ | `1` | $0, 1, d_{(3,3)}$ |
| `0 1 1` | $d_{(1,1:3)}$ | $1, 0, d_{(2,3)}$ | `1` | $1, 1, d_{(3,3)}$ |
| `1 0 0` | $d_{(3,1:2)}, d_{(1,3)}$ | $d_{(2,1:3)}$ | `1` | $1, 0, d_{(3,3)}$ |
| `1 0 1` | $d_{(2,1:2)}, d_{(1,3)}$ | $0, 1, d_{(2,3)}$ | `1` | $1, 1, d_{(3,3)}$ |
| `1 1 0` | $d_{(3,1:2)}, d_{(1,3)}$ | $0, 0, d_{(2,3)}$ | `1` | $1, 1, d_{(3,3)}$ |
| `1 1 1` | $0, 0, d_{(1,3)}$ | $1, 1, d_{(2,3)}$ | `1` | $1, 1, d_{(3,3)}$ |

The 24 non-canonical patterns of the form `01x11x111x`, `10x11x111x`, or `11x11x111x` (where an "x" denotes a "don't care" bit) are not generated in the result of a computational operation. However, as listed in Table 3.3, these 24 bit patterns do map to values in the range 0 through 999. The bit pattern in a NaN trailing significand field can affect how the NaN is propagated (see 6.2).

---

### 3.6 Interchange format parameters

Interchange formats support the exchange of floating-point data between implementations. In each radix, the precision and range of an interchange format is defined by its size; interchange of a floating-point datum of a given size is therefore always exact with no possibility of overflow or underflow.

This standard defines binary interchange formats of widths 16, 32, 64, and 128 bits, and in general for any multiple of 32 bits of at least 128 bits. Decimal interchange formats are defined for any multiple of 32 bits of at least 32 bits.

The parameters $p$ and $emax$ for every interchange format width are shown in Table 3.5 for binary interchange formats and in Table 3.6 for decimal interchange formats. The encodings for the interchange formats are as described in 3.4 and 3.5.2; the encoding parameters for each interchange format width are also shown in Tables 3.5 and 3.6.

**Table 3.5—Binary interchange format parameters**

| Parameter | binary16 | binary32 | binary64 | binary128 | binary$\{k\}$ ($k \ge 128$) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| $k$, storage width in bits | 16 | 32 | 64 | 128 | multiple of 32 |
| $p$, precision in bits | 11 | 24 | 53 | 113 | $k - \text{round}(4 \times \log_2(k)) + 13$ |
| $emax$, maximum exponent $e$ | 15 | 127 | 1023 | 16383 | $2^{(k - p - 1)} - 1$ |
| ***Encoding parameters*** | | | | | |
| $bias$, $E - e$ | 15 | 127 | 1023 | 16383 | $emax$ |
| sign bit | 1 | 1 | 1 | 1 | 1 |
| $w$, exponent field width in bits | 5 | 8 | 11 | 15 | $\text{round}(4 \times \log_2(k)) - 13$ |
| $t$, trailing significand field width in bits | 10 | 23 | 52 | 112 | $k - w - 1$ |
| $k$, storage width in bits | 16 | 32 | 64 | 128 | $1 + w + t$ |

In Table 3.5, $\text{round}()$ rounds to the nearest integer.

For example, binary256 would have $p = 237$ and $emax = 262143$.

**Table 3.6—Decimal interchange format parameters**

| Parameter | decimal32 | decimal64 | decimal128 | decimal$\{k\}$ ($k \ge 32$) |
| :--- | :---: | :---: | :---: | :---: |
| $k$, storage width in bits | 32 | 64 | 128 | multiple of 32 |
| $p$, precision in digits | 7 | 16 | 34 | $9 \times k / 32 - 2$ |
| $emax$ | 96 | 384 | 6144 | $3 \times 2^{(k / 16 + 3)}$ |
| ***Encoding parameters*** | | | | |
| $bias$, $E - q$ | 101 | 398 | 6176 | $emax + p - 2$ |
| sign bit | 1 | 1 | 1 | 1 |
| $w + 5$, combination field width in bits | 11 | 13 | 17 | $k / 16 + 9$ |
| $t$, trailing significand field width in bits | 20 | 50 | 110 | $15 \times k / 16 - 10$ |
| $k$, storage width in bits | 32 | 64 | 128 | $1 + 5 + w + t$ |

For example, decimal256 would have $p = 70$ and $emax = 1572864$.

> **NOTE**—This standard defines the representation of individual data as conceptual Level 4 entities. Applications exchanging data between different implementations must communicate certain parameters that describe the formats and layout of the data. Besides issues such as byte order which affect all data interchange, certain implementation options allowed by this standard must also be considered:
>
> - for binary formats, how signaling NaNs are distinguished from quiet NaNs
> - for decimal formats, whether binary or decimal encoding is used.
>
> This standard does not define how these parameters are to be communicated.

---

### 3.7 Extended and extendable precisions

Extended and extendable precision formats are recommended for extending the precisions used for arithmetic beyond the basic formats. Specifically:

- An **extended precision format** is an arithmetic format that extends a supported basic format with both wider precision and wider range.
- An **extendable precision format** is an arithmetic format with a precision and range that are defined under user control.

These formats are characterized by the parameters $b$, $p$, and $emax$, which may match those of an interchange format and shall:

- provide all the representations of floating-point data defined in terms of those parameters in 3.2 and 3.3
- provide all the operations of this standard, as defined in Clause 5, for that format.

Encodings in these formats should be fixed width and may match those of an interchange format. Each representation of a floating-point number has a unique canonical encoding and may have non-canonical encodings. Each NaN in these formats has a payload, which might encode diagnostic information. Each NaN payload has a canonical encoding and may have non-canonical encodings. All other aspects of encodings for these formats are implementation defined.

Language standards should define mechanisms supporting extendable precision for each supported radix. Language standards supporting extendable precision shall permit users to specify $p$ and $emax$. Language standards shall also allow the specification of an extendable precision by specifying $p$ alone; in this case $emax$ shall be defined by the language standard to be at least $1000 \times p$ when $p$ is $\ge 237$ bits in a binary format or $p$ is $\ge 51$ digits in a decimal format.

Language standards or implementations should support an extended precision format that extends the widest basic format that is supported in that radix. Table 3.7 specifies the minimum precision and exponent range of the extended precision format for each basic format.

**Table 3.7—Extended format parameters for floating-point numbers**

| Parameter | Extended format: binary32 | Extended format: binary64 | Extended format: binary128 | Extended format: decimal64 | Extended format: decimal128 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| $p$ digits $\ge$ | 32 | 64 | 128 | 22 | 40 |
| $emax \ge$ | 1023 | 16383 | 65535 | 6144 | 24576 |

> **NOTE 1**—For extended formats, the minimum exponent range is that of the next wider basic format, if there is one, while the minimum precision is intermediate between a given basic format and the next wider basic format.

> **NOTE 2**—For interchange of binary floating-point data, the width $k$ in bits of the smallest format that will allow the encoding of a significand of at least $p$ bits is given by:
>
> $$k = 32 \times \text{ceiling}\big((p + \text{round}(4 \times \log_2(p + \text{round}(4 \times \log_2(p)) - 13)) - 13) / 32\big),$$
>
> where $\text{round}()$ rounds to the nearest integer and $p \ge 113$; for smaller values of $p$, see Table 3.5.
>
> For interchange of decimal floating-point data, the width $k$ in bits of the smallest format that will allow the encoding of a significand of at least $p$ digits is given by:
>
> $$k = 32 \times \text{ceiling}\big((p + 2) / 9\big), \quad \text{where } p \ge 1.$$
>
> In both cases the chosen format might have a larger precision (see 3.4 and 3.5.2).

> **NOTE 3**—For binary formats, the precision $p$ should be at least 3, as some numerical properties do not hold for lower precisions.
>
> Similarly, $emax$ should be at least 2 to support the operations listed in 9.2.
